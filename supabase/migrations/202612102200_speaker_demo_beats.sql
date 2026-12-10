-- Add the four deterministic speaker-led demo beats to the already protected
-- host RPC. The caller still needs the existing private host code; no new grant,
-- public credential, table, or Realtime publication is introduced.
alter table public.pulses
  add column if not exists source text not null default 'participant'
  check (source in ('participant', 'seed'));

drop policy if exists "public can submit to open rooms" on public.pulses;
create policy "public can submit to open rooms" on public.pulses for insert to anon, authenticated
with check (
  room_code ~ '^[a-z0-9-]{3,48}$'
  and mood in ('spark', 'curious', 'stuck')
  and char_length(message) <= 120
  and source = 'participant'
  and exists (select 1 from public.rooms where rooms.room_code = pulses.room_code and rooms.accepting_pulses)
);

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

revoke all on function public.room_host_action(text, text, text, jsonb) from public;
grant execute on function public.room_host_action(text, text, text, jsonb) to anon, authenticated;
