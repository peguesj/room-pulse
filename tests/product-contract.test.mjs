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
  assert.doesNotMatch(sql, /publication supabase_realtime add table public\.room_host_keys/)
})

test('Product exposes distinct participant, display, and host surfaces', async () => {
  const source = await readFile(new URL('src/main.js', root), 'utf8')
  assert.match(source, /view === 'display'/)
  assert.match(source, /view === 'host'/)
  assert.match(source, /CONTROL THE ROOM/)
  assert.match(source, /data-results-curtain/)
  assert.match(source, /setAcceptingPulses/)
})
