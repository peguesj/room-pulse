-- Room Pulse: intentionally small Builder Day schema.
create extension if not exists pgcrypto;

create table if not exists public.pulses (
  id uuid primary key default gen_random_uuid(),
  room_code text not null check (room_code ~ '^[a-z0-9-]{3,48}$'),
  mood text not null check (mood in ('spark', 'curious', 'stuck')),
  message text not null default '' check (char_length(message) <= 120),
  created_at timestamptz not null default now()
);

create index if not exists pulses_room_created_idx
  on public.pulses (room_code, created_at desc);

alter table public.pulses enable row level security;

drop policy if exists "public can read demo pulses" on public.pulses;
create policy "public can read demo pulses"
  on public.pulses for select
  to anon, authenticated
  using (true);

drop policy if exists "public can submit bounded demo pulses" on public.pulses;
create policy "public can submit bounded demo pulses"
  on public.pulses for insert
  to anon, authenticated
  with check (
    room_code ~ '^[a-z0-9-]{3,48}$'
    and mood in ('spark', 'curious', 'stuck')
    and char_length(message) <= 120
  );

-- Idempotently add this table to the Postgres Changes publication.
do $$
begin
  alter publication supabase_realtime add table public.pulses;
exception
  when duplicate_object then null;
end $$;

-- Optional cleanup after a demo day:
-- delete from public.pulses where created_at < now() - interval '7 days';
