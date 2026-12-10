import { chromium } from 'playwright'
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { SPEAKER_BEATS } from '../src/lib/pulse-store.js'

const origin = process.env.ROOM_PULSE_ORIGIN || 'https://pulse.lgtm.build/'
const hostCodePath = process.env.ROOM_PULSE_HOST_CODE_FILE || '/Users/jeremiah/.config/room-pulse/host-code'
const hostCode = (await readFile(hostCodePath, 'utf8')).trim()
if (hostCode.length < 8) throw new Error('private host code is unavailable')

const evidenceUrl = new URL('../evidence/production/', import.meta.url)
await mkdir(evidenceUrl, { recursive: true })
const browser = await chromium.launch({ headless: true, executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' })
const context = await browser.newContext({ viewport: { width: 1512, height: 982 } })
const host = await context.newPage()
const participant = await context.newPage()
const display = await context.newPage()
const errors = []
const badResponses = []
for (const page of [host, participant, display]) {
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()))
  page.on('response', (response) => response.status() >= 400 && badResponses.push(`${response.status()} ${response.url()}`))
}

await host.goto(`${origin}?room=builder-day&view=host`, { waitUntil: 'networkidle' })
await host.getByLabel('Host code').fill(hostCode)
await host.getByRole('button', { name: /Unlock host controls/ }).click()
await host.locator('[data-host-controls]').waitFor({ state: 'visible' })
for (const beat of SPEAKER_BEATS) {
  await host.locator(`[data-speaker-beat="${beat.id}"]`).click()
  await host.getByText('Room updated.').waitFor()
  const expectedTotal = Object.values(beat.distribution).reduce((sum, count) => sum + count, 0)
  await host.locator('[data-total]').filter({ hasText: String(expectedTotal) }).waitFor()
  await host.locator('[data-seed-note]').filter({ hasText: `${expectedTotal} SEEDED PULSES` }).waitFor()
}

await Promise.all([
  participant.goto(`${origin}?room=builder-day`, { waitUntil: 'networkidle' }),
  display.goto(`${origin}?room=builder-day&view=display`, { waitUntil: 'networkidle' }),
])
for (const page of [host, participant, display]) await page.getByText('SUPABASE REALTIME', { exact: true }).waitFor()
await participant.getByRole('heading', { name: 'Should we go deeper, move on, or pause?' }).waitFor()
if (!(await display.locator('.display-join canvas[data-qr="guest"]').isVisible())) throw new Error('production display Guest QR missing')
if (!(await display.locator('.display-join canvas[data-qr="host"]').isVisible())) throw new Error('production display Host QR missing')
const qrTemp = mkdtempSync(join(tmpdir(), 'room-pulse-production-qr-'))
const decoder = fileURLToPath(new URL('./qr-decode.swift', import.meta.url))
const decodeCanvas = async (selector, name) => {
  const dataUrl = await display.locator(selector).evaluate((canvas) => canvas.toDataURL())
  const path = join(qrTemp, `${name}.png`)
  writeFileSync(path, Buffer.from(dataUrl.split(',')[1], 'base64'))
  return new URL(execFileSync('swift', [decoder, path], { encoding: 'utf8' }).trim())
}
const [decodedGuest, decodedHost] = await Promise.all([
  decodeCanvas('.display-join canvas[data-qr="guest"]', 'guest'),
  decodeCanvas('.display-join canvas[data-qr="host"]', 'host'),
])
rmSync(qrTemp, { recursive: true, force: true })
if (decodedGuest.searchParams.get('room') !== 'builder-day' || decodedGuest.searchParams.has('view')) throw new Error('production Guest QR route is invalid')
if (decodedHost.searchParams.get('room') !== 'builder-day' || decodedHost.searchParams.get('view') !== 'host') throw new Error('production Host QR route is invalid')
for (const decoded of [decodedGuest, decodedHost]) {
  if (decoded.hash || [...decoded.searchParams].some(([key]) => /auth|code|token|key|secret|password/i.test(key))) throw new Error('production QR contains credential material')
}

const before = Number(await display.locator('[data-total]').textContent())
await participant.getByRole('button', { name: /Spark/ }).click()
await participant.getByText('Spark sent. The room moved.').waitFor()
await display.locator('[data-total]').filter({ hasText: String(before + 1) }).waitFor()

await host.getByRole('button', { name: 'Hide results' }).click()
await display.locator('[data-results-curtain]').waitFor({ state: 'visible' })
await host.getByRole('button', { name: 'Reveal results' }).click()
await display.locator('[data-results-curtain]').waitFor({ state: 'hidden' })
await host.getByRole('button', { name: 'Pause responses' }).click()
await participant.locator('[data-pulse-fieldset][disabled]').waitFor()
await host.getByRole('button', { name: 'Reopen responses' }).click()
await participant.locator('[data-pulse-fieldset]:not([disabled])').waitFor()

await host.getByRole('button', { name: 'Clear all pulses' }).click()
await display.locator('[data-total]').filter({ hasText: '0' }).waitFor()
await host.getByRole('button', { name: 'Reload demo pulses' }).click()
await display.locator('[data-total]').filter({ hasText: '4' }).waitFor()

await display.screenshot({ path: fileURLToPath(new URL('display-live.png', evidenceUrl)), fullPage: true })
await participant.screenshot({ path: fileURLToPath(new URL('participant-live.png', evidenceUrl)), fullPage: true })

const artifactChecks = {}
for (const path of ['atlas/', 'builder-day/', 'builder-day/participants/', 'field-operations/room-pulse-field-operations.ipynb', 'artifacts/idfw/artifact-manifest.json']) {
  const response = await context.request.get(new URL(path, origin).href)
  artifactChecks[path] = response.status()
  if (!response.ok()) throw new Error(`${path} returned ${response.status()}`)
}

await browser.close()
if (errors.length) throw new Error(`browser errors: ${errors.join('; ')}`)
if (badResponses.length) throw new Error(`bad responses: ${badResponses.join('; ')}`)
const receipt = {
  schema: 'room-pulse.production-acceptance/1',
  observedAt: new Date().toISOString(),
  origin,
  status: 'passed',
  backend: 'supabase-staging.vantage.3vs.io',
  roles: ['presenter', 'attendee', 'shared display'],
  gates: ['host authorization', 'four speaker beats', 'seed provenance', 'dual QR routes', 'competition question', 'live Realtime update', 'hide/reveal', 'pause/reopen', 'clear/reset'],
  artifacts: artifactChecks,
  secretsRecorded: false,
}
await writeFile(new URL('acceptance.json', evidenceUrl), `${JSON.stringify(receipt, null, 2)}\n`)
console.log(JSON.stringify(receipt, null, 2))
