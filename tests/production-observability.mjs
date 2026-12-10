import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { resolve4 } from 'node:dns/promises'
import tls from 'node:tls'
import { writeFile } from 'node:fs/promises'

const exec = promisify(execFile)
const origin = new URL(process.env.ROOM_PULSE_ORIGIN || 'https://pulse.lgtm.build/')
const supabaseOrigin = new URL(process.env.ROOM_PULSE_SUPABASE_URL || 'https://supabase-staging.vantage.3vs.io')
const expectedRelease = process.env.ROOM_PULSE_EXPECTED_RELEASE
const anonKey = process.env.ROOM_PULSE_SUPABASE_ANON_KEY
if (!anonKey) throw new Error('ROOM_PULSE_SUPABASE_ANON_KEY is required but is never recorded')
if (!expectedRelease || !/^[a-f0-9]{12}-[a-f0-9]{12}$/.test(expectedRelease)) throw new Error('ROOM_PULSE_EXPECTED_RELEASE is required')

const addresses = await resolve4(origin.hostname)
if (!addresses.includes('68.183.24.135')) throw new Error(`unexpected production address: ${addresses.join(', ')}`)

const certificate = await new Promise((resolve, reject) => {
  const socket = tls.connect({ host: origin.hostname, port: 443, servername: origin.hostname, rejectUnauthorized: true }, () => {
    const peer = socket.getPeerCertificate()
    resolve({ subject: peer.subject?.CN, issuer: peer.issuer?.O || peer.issuer?.CN, validFrom: peer.valid_from, validTo: peer.valid_to, authorized: socket.authorized })
    socket.end()
  })
  socket.setTimeout(10000, () => socket.destroy(new Error('TLS observation timed out')))
  socket.on('error', reject)
})
if (!certificate.authorized || certificate.subject !== origin.hostname) throw new Error(`TLS identity mismatch: ${JSON.stringify(certificate)}`)

const paths = ['/', '/atlas/', '/builder-day/', '/builder-day/participants/', '/artifacts/idfw/artifact-manifest.json', '/field-operations/room-pulse-field-operations.ipynb']
const endpoints = []
for (const path of paths) {
  const response = await fetch(new URL(path, origin), { redirect: 'error' })
  endpoints.push({ path, status: response.status, contentType: response.headers.get('content-type'), cacheControl: response.headers.get('cache-control') })
  if (response.status !== 200) throw new Error(`${path} returned ${response.status}`)
}
const appHeaders = await fetch(origin, { method: 'HEAD' })
for (const required of ['content-security-policy', 'x-frame-options', 'x-content-type-options', 'permissions-policy']) {
  if (!appHeaders.headers.get(required)) throw new Error(`missing production header: ${required}`)
}

const roomResponse = await fetch(new URL('/rest/v1/rooms?select=room_code,updated_at&room_code=eq.builder-day', supabaseOrigin), {
  headers: { apikey: anonKey, Authorization: `Bearer ${anonKey}` },
})
const rooms = await roomResponse.json()
if (roomResponse.status !== 200 || !Array.isArray(rooms) || rooms.length !== 1) throw new Error(`Supabase public read failed (${roomResponse.status})`)

const remoteCommand = String.raw`set -e
readlink -f /var/www/vhosts/fullsend.lgtm.build/pulse-current
for name in vws-supabase-db vws-supabase-gateway vws-supabase-rest realtime-dev.vws-supabase-realtime; do docker inspect -f '{{.Name}}|{{.State.Status}}|{{if .State.Health}}{{.State.Health.Status}}{{else}}not-configured{{end}}' "$name"; done
docker exec -i vws-supabase-db psql -At -F '|' -U supabase_admin -d postgres -c "select (select count(*) from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename in ('rooms','pulses')),(select count(*) from pg_policies where schemaname='public' and tablename in ('rooms','pulses')),(select relreplident::text from pg_class where oid='public.pulses'::regclass);"`
const { stdout } = await exec('ssh', ['3vs-do', remoteCommand], { timeout: 20000, maxBuffer: 1024 * 1024 })
const lines = stdout.trim().split('\n')
const release = lines.shift()
const database = lines.pop().split('|')
const containers = lines.map((line) => {
  const [name, status, health] = line.split('|')
  return { name, status, health }
})
if (!release.endsWith(`/pulse-releases/${expectedRelease}`)) throw new Error(`unexpected release: ${release}`)
if (containers.some(({ status, health }) => status !== 'running' || !['healthy', 'not-configured'].includes(health))) throw new Error(`unhealthy container state: ${JSON.stringify(containers)}`)
if (database[0] !== '2' || Number(database[1]) < 3 || database[2] !== 'f') throw new Error(`database telemetry mismatch: ${database.join('|')}`)

const receipt = {
  schema: 'room-pulse.production-observability/1',
  observedAt: new Date().toISOString(),
  status: 'passed',
  axes: {
    process: { host: '3vs-do', release, containers },
    endpoint: { origin: origin.href, addresses, certificate, endpoints, requiredSecurityHeaders: ['content-security-policy', 'x-frame-options', 'x-content-type-options', 'permissions-policy'] },
    telemetry: { supabaseOrigin: supabaseOrigin.origin, publicRoomReadStatus: roomResponse.status, publicRoomRows: rooms.length, realtimePublicationTables: Number(database[0]), rowLevelPolicies: Number(database[1]), pulsesReplicaIdentity: database[2], realtimeBrowserEvidence: 'evidence/production/acceptance.json' },
  },
  secretsRecorded: false,
}
await writeFile(new URL('../evidence/production/observability.json', import.meta.url), `${JSON.stringify(receipt, null, 2)}\n`)
console.log(JSON.stringify(receipt, null, 2))
