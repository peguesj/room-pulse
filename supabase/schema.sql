-- Room Pulse production schema: public participation, passcode-bounded host control.
-- Host codes are never stored in plaintext and never enter Realtime payloads.
create extension if not exists pgcrypto with schema extensions;

create table if not exists public.rooms (
  room_code text primary key check (room_code ~ '^[a-z0-9-]{3,48}$'),
  question text not null default 'Where are you right now?' check (char_length(question) between 1 and 140),
  results_visible boolean not null default true,
  accepting_pulses boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.room_host_keys (
  room_code text primary key references public.rooms(room_code) on delete cascade,
  host_code_hash text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.pulses (
  id uuid primary key default gen_random_uuid(),
  room_code text not null references public.rooms(room_code) on delete cascade,
  mood text not null check (mood in ('spark', 'curious', 'stuck')),
  message text not null default '' check (char_length(message) <= 120),
  source text not null default 'participant' check (source in ('participant', 'seed')),
  created_at timestamptz not null default now()
);

create index if not exists pulses_room_created_idx on public.pulses (room_code, created_at desc);

-- Realtime filters DELETE events using the old row. Keep the full row available so
-- room-scoped subscribers receive host clear/reset actions immediately.
alter table public.pulses replica identity full;
alter table public.rooms enable row level security;
alter table public.room_host_keys enable row level security;
alter table public.pulses enable row level security;

drop policy if exists "public can read room state" on public.rooms;
create policy "public can read room state" on public.rooms for select to anon, authenticated using (true);
drop policy if exists "public can read pulses" on public.pulses;
create policy "public can read pulses" on public.pulses for select to anon, authenticated using (true);
drop policy if exists "public can submit to open rooms" on public.pulses;
create policy "public can submit to open rooms" on public.pulses for insert to anon, authenticated
with check (
  room_code ~ '^[a-z0-9-]{3,48}$'
  and mood in ('spark', 'curious', 'stuck')
  and char_length(message) <= 120
  and source = 'participant'
  and exists (select 1 from public.rooms where rooms.room_code = pulses.room_code and rooms.accepting_pulses)
);

revoke all on public.room_host_keys from anon, authenticated;
revoke insert, update, delete on public.rooms from anon, authenticated;
revoke update, delete on public.pulses from anon, authenticated;
grant usage on schema public to anon, authenticated;
grant select on public.rooms, public.pulses to anon, authenticated;
grant insert on public.pulses to anon, authenticated;

create or replace function public.create_room(
  p_room_code text,
  p_host_code text,
  p_question text default 'Where are you right now?'
) returns public.rooms
language plpgsql security definer
set search_path = public, extensions
as $$
declare created_room public.rooms;
begin
  if p_room_code !~ '^[a-z0-9-]{3,48}$' then raise exception 'invalid room code'; end if;
  if char_length(p_host_code) < 8 or char_length(p_host_code) > 128 then raise exception 'host code must be 8–128 characters'; end if;
  if char_length(trim(p_question)) < 1 or char_length(trim(p_question)) > 140 then raise exception 'invalid question'; end if;
  insert into public.rooms (room_code, question) values (p_room_code, trim(p_question)) returning * into created_room;
  insert into public.room_host_keys (room_code, host_code_hash) values (p_room_code, crypt(p_host_code, gen_salt('bf', 10)));
  return created_room;
exception when unique_violation then raise exception 'room already exists';
end;
$$;

create or replace function public.room_host_action(
  p_room_code text,
  p_host_code text,
  p_action text,
  p_payload jsonb default '{}'::jsonb
) returns jsonb
language plpgsql security definer
set search_path = public, extensions
as $$
declare stored_hash text; new_question text; beat_id text;
begin
  select host_code_hash into stored_hash from public.room_host_keys where room_code = p_room_code;
  if stored_hash is null or crypt(p_host_code, stored_hash) <> stored_hash then raise exception 'host authorization failed'; end if;

  case p_action
    when 'authorize' then null;
    when 'question' then
      new_question := trim(coalesce(p_payload->>'question', ''));
      if char_length(new_question) < 1 or char_length(new_question) > 140 then raise exception 'invalid question'; end if;
      update public.rooms set question = new_question, updated_at = now() where room_code = p_room_code;
    when 'results' then
      update public.rooms set results_visible = coalesce((p_payload->>'value')::boolean, true), updated_at = now() where room_code = p_room_code;
    when 'accepting' then
      update public.rooms set accepting_pulses = coalesce((p_payload->>'value')::boolean, true), updated_at = now() where room_code = p_room_code;
    when 'clear' then
      delete from public.pulses where room_code = p_room_code;
      update public.rooms set updated_at = now() where room_code = p_room_code;
    when 'seed' then
      delete from public.pulses where room_code = p_room_code;
      insert into public.pulses (room_code, mood, message, source) values
        (p_room_code, 'curious', 'Where does this go next?', 'seed'),
        (p_room_code, 'spark', 'That clicked.', 'seed'),
        (p_room_code, 'stuck', 'One beat behind.', 'seed'),
        (p_room_code, 'spark', 'Keep going.', 'seed');
      update public.rooms set question = 'Where are you right now?', results_visible = true, accepting_pulses = true, updated_at = now() where room_code = p_room_code;
    when 'beat' then
      beat_id := coalesce(p_payload->>'beat', '');
      delete from public.pulses where room_code = p_room_code;
      case beat_id
        when 'curiosity-introduction' then
          insert into public.pulses (room_code, mood, message, source)
          select p_room_code, mood, message, 'seed' from (values
            ('spark','Curiosity is warming up.'),('spark',''),
            ('curious','Curious leads while the audience joins.'),('curious',''),('curious',''),('curious',''),('curious',''),('curious',''),
            ('stuck','')) seeded(mood,message);
          new_question := 'What are you curious about right now?';
        when 'tension-confusion' then
          insert into public.pulses (room_code, mood, message, source)
          select p_room_code, mood, message, 'seed' from (values
            ('spark',''),('curious',''),('curious',''),
            ('stuck','Stuck rises and gives the presenter a visible recovery cue.'),('stuck',''),('stuck',''),('stuck',''),('stuck',''),('stuck','')) seeded(mood,message);
          new_question := 'Where did I lose you?';
        when 'reveal-spark' then
          insert into public.pulses (room_code, mood, message, source)
          select p_room_code, mood, message, 'seed' from (values
            ('spark','Spark takes the lead at the technical reveal.'),('spark',''),('spark',''),('spark',''),('spark',''),('spark',''),('spark',''),
            ('curious',''),('curious',''),('stuck','')) seeded(mood,message);
          new_question := 'What just clicked?';
        when 'decision-curiosity' then
          insert into public.pulses (room_code, mood, message, source)
          select p_room_code, mood, message, 'seed' from (values
            ('spark',''),('spark',''),('spark',''),
            ('curious','Curious leads into the closing decision.'),('curious',''),('curious',''),('curious',''),('curious',''),
            ('stuck',''),('stuck','')) seeded(mood,message);
          new_question := 'Should we go deeper, move on, or pause?';
        else raise exception 'unsupported speaker beat';
      end case;
      update public.rooms set question = new_question, results_visible = true, accepting_pulses = true, updated_at = now() where room_code = p_room_code;
    else raise exception 'unsupported host action';
  end case;
  return jsonb_build_object('ok', true, 'action', p_action, 'room_code', p_room_code);
end;
$$;

revoke all on function public.create_room(text, text, text) from public;
revoke all on function public.room_host_action(text, text, text, jsonb) from public;
grant execute on function public.create_room(text, text, text) to anon, authenticated;
grant execute on function public.room_host_action(text, text, text, jsonb) to anon, authenticated;

do $$ begin alter publication supabase_realtime add table public.rooms; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.pulses; exception when duplicate_object then null; end $$;

-- Bootstrap once with a private 8+ character code:
-- select public.create_room('builder-day', 'replace-with-a-private-host-code', 'Where are you right now?');
