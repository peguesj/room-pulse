import { chromium } from 'playwright'
import { randomBytes } from 'node:crypto'
import { writeFile } from 'node:fs/promises'

const origin = process.env.ROOM_PULSE_ORIGIN || 'https://pulse.lgtm.build/'
const supabaseOrigin = process.env.ROOM_PULSE_SUPABASE_URL || 'https://supabase-staging.vantage.3vs.io'
const anonKey = process.env.ROOM_PULSE_SUPABASE_ANON_KEY
if (!anonKey) throw new Error('ROOM_PULSE_SUPABASE_ANON_KEY is required but is never recorded')
const headers = { apikey: anonKey, Authorization: `Bearer ${anonKey}`, 'Content-Type': 'application/json' }
const wrongHostCode = `invalid-${randomBytes(12).toString('hex')}`

const roomBeforeResponse = await fetch(`${supabaseOrigin}/rest/v1/rooms?select=question,results_visible,accepting_pulses,updated_at&room_code=eq.builder-day`, { headers })
const roomBefore = (await roomBeforeResponse.json())[0]
if (roomBeforeResponse.status !== 200 || !roomBefore) throw new Error('baseline room read unavailable')

const privateRead = await fetch(`${supabaseOrigin}/rest/v1/room_host_keys?select=room_code`, { headers })
if (privateRead.status < 400) throw new Error(`private verifier table unexpectedly readable (${privateRead.status})`)

const wrongRpc = await fetch(`${supabaseOrigin}/rest/v1/rpc/room_host_action`, {
  method: 'POST', headers, body: JSON.stringify({ p_room_code: 'builder-day', p_host_code: wrongHostCode, p_action: 'clear', p_payload: {} }),
})
if (wrongRpc.status < 400) throw new Error(`wrong host code unexpectedly accepted (${wrongRpc.status})`)

const spoofedSeed = await fetch(`${supabaseOrigin}/rest/v1/pulses`, {
  method: 'POST', headers: { ...headers, Prefer: 'return=representation' }, body: JSON.stringify({ room_code: 'builder-day', mood: 'spark', message: 'spoofed seed', source: 'seed' }),
})
if (spoofedSeed.status < 400) throw new Error(`anonymous seed provenance spoof unexpectedly accepted (${spoofedSeed.status})`)

const anonymousMutation = await fetch(`${supabaseOrigin}/rest/v1/rooms?room_code=eq.builder-day`, {
  method: 'PATCH', headers: { ...headers, Prefer: 'return=representation' }, body: JSON.stringify({ question: 'unauthorized mutation' }),
})
const anonymousMutationRows = anonymousMutation.status < 400 ? await anonymousMutation.json() : []
if (anonymousMutation.status < 400 && (!Array.isArray(anonymousMutationRows) || anonymousMutationRows.length !== 0)) throw new Error('anonymous direct room mutation unexpectedly changed a row')

const roomAfterResponse = await fetch(`${supabaseOrigin}/rest/v1/rooms?select=question,results_visible,accepting_pulses,updated_at&room_code=eq.builder-day`, { headers })
const roomAfter = (await roomAfterResponse.json())[0]
if (JSON.stringify(roomBefore) !== JSON.stringify(roomAfter)) throw new Error('denied operations changed room state')

const browser = await chromium.launch({ headless: true, executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' })
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
const browserErrors = []
page.on('pageerror', (error) => browserErrors.push(error.message))
await page.goto(`${origin}?room=builder-day&view=host`, { waitUntil: 'networkidle' })
await page.getByLabel('Host code').fill(wrongHostCode)
await page.getByRole('button', { name: 'Unlock host controls' }).click()
await page.getByText('Host code rejected.').waitFor()
if (await page.locator('[data-host-controls]').isVisible()) throw new Error('host controls became visible after rejected authorization')
await browser.close()
if (browserErrors.length) throw new Error(`browser errors: ${browserErrors.join('; ')}`)

const receipt = {
  schema: 'room-pulse.production-security/1',
  observedAt: new Date().toISOString(),
  status: 'passed',
  origin,
  supabaseOrigin,
  checks: {
    privateVerifierTableRead: { status: privateRead.status, denied: true },
    wrongHostRpc: { status: wrongRpc.status, denied: true },
    anonymousSeedSpoof: { status: spoofedSeed.status, denied: true },
    anonymousDirectMutation: { status: anonymousMutation.status, returnedRows: anonymousMutationRows.length, changedState: false },
    hostUiWrongCode: { controlsVisible: false, rejectionVisible: true },
  },
  secretsRecorded: false,
}
await writeFile(new URL('../evidence/production/security.json', import.meta.url), `${JSON.stringify(receipt, null, 2)}\n`)
console.log(JSON.stringify(receipt, null, 2))
