import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

const root = new URL('../', import.meta.url)

test('Supabase contract isolates host verifier and protects mutations behind RPC', async () => {
  const sql = await readFile(new URL('supabase/schema.sql', root), 'utf8')
  assert.match(sql, /create table if not exists public\.room_host_keys/)
  assert.match(sql, /revoke all on public\.room_host_keys from anon, authenticated/)
  assert.match(sql, /grant usage on schema public to anon, authenticated/)
  assert.match(sql, /security definer/)
  assert.match(sql, /crypt\(p_host_code, stored_hash\)/)
  assert.match(sql, /when 'beat' then/)
  assert.match(sql, /curiosity-introduction/)
  assert.match(sql, /decision-curiosity/)
  assert.match(sql, /source text not null default 'participant'/)
  assert.match(sql, /source = 'participant'/)
  assert.match(sql, /'seed'/)
  assert.doesNotMatch(sql, /publication supabase_realtime add table public\.room_host_keys/)
})

test('Product exposes distinct participant, display, and host surfaces', async () => {
  const source = await readFile(new URL('src/main.js', root), 'utf8')
  assert.match(source, /view === 'display'/)
  assert.match(source, /view === 'host'/)
  assert.match(source, /CONTROL THE ROOM/)
  assert.match(source, /data-results-curtain/)
  assert.match(source, /setAcceptingPulses/)
  assert.match(source, /SPEAKER_BEATS/)
  assert.match(source, /data-speaker-beat/)
  assert.match(source, /canvas\.dataset\.qr === 'host' \? hostUrl\.href : participantUrl\.href/)
  assert.match(source, /hostUrl = urlFor\('host'\)/)
  assert.match(source, /url\.hash = ''/)
  assert.doesNotMatch(source, /hostUrl\.searchParams\.set\(['"]host/)
})

test('speaker beat migration is additive and retains host authorization', async () => {
  const migration = await readFile(new URL('supabase/migrations/202612102200_speaker_demo_beats.sql', root), 'utf8')
  assert.match(migration, /crypt\(p_host_code, stored_hash\)/)
  assert.match(migration, /p_action text/)
  assert.match(migration, /when 'beat' then/)
  assert.match(migration, /source = 'participant'/)
  assert.match(migration, /message, source/)
  assert.doesNotMatch(migration, /create table|alter table .* disable row level security/i)
})
