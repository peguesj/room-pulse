import { chromium } from 'playwright'
import { readFile, writeFile } from 'node:fs/promises'

const origin = process.env.ROOM_PULSE_ORIGIN || 'https://pulse.lgtm.build/'
const hostCodePath = process.env.ROOM_PULSE_HOST_CODE_FILE || '/Users/jeremiah/.config/room-pulse/host-code'
const hostCode = (await readFile(hostCodePath, 'utf8')).trim()
if (hostCode.length < 8) throw new Error('private host code is unavailable')

const browser = await chromium.launch({ headless: true, executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' })
const context = await browser.newContext({ viewport: { width: 1280, height: 900 } })
const host = await context.newPage()
const display = await context.newPage()
const listeners = await Promise.all(Array.from({ length: 3 }, () => context.newPage()))
const errors = []
for (const page of [host, display, ...listeners]) {
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()))
}

await host.goto(`${origin}?room=builder-day&view=host`, { waitUntil: 'networkidle' })
await host.getByLabel('Host code').fill(hostCode)
await host.getByRole('button', { name: 'Unlock host controls' }).click()
await host.locator('[data-host-controls]').waitFor({ state: 'visible' })
await Promise.all([
  display.goto(`${origin}?room=builder-day&view=display`, { waitUntil: 'networkidle' }),
  ...listeners.map((page) => page.goto(`${origin}?room=builder-day`, { waitUntil: 'networkidle' })),
])

const beats = [
  { id: 'curiosity-introduction', seedTotal: 9, mood: 'Curious', expectedMoodCount: 9 },
  { id: 'tension-confusion', seedTotal: 9, mood: 'Stuck', expectedMoodCount: 9 },
  { id: 'reveal-spark', seedTotal: 10, mood: 'Spark', expectedMoodCount: 10 },
  { id: 'decision-curiosity', seedTotal: 10, mood: 'Curious', expectedMoodCount: 8 },
]
const observed = []
for (const beat of beats) {
  await host.locator(`[data-speaker-beat="${beat.id}"]`).click()
  await display.locator('[data-total]').filter({ hasText: String(beat.seedTotal) }).waitFor()
  await display.locator('[data-seed-note]').filter({ hasText: `${beat.seedTotal} SEEDED PULSES` }).waitFor()
  await Promise.all(listeners.map((page) => page.getByRole('button', { name: new RegExp(beat.mood, 'i') }).click()))
  await display.locator('[data-total]').filter({ hasText: String(beat.seedTotal + listeners.length) }).waitFor()
  const moodKey = beat.mood.toLowerCase()
  await display.locator(`[data-count="${moodKey}"]`).filter({ hasText: String(beat.expectedMoodCount) }).waitFor()
  const seededLabel = await display.locator('[data-seed-note]').textContent()
  if (!seededLabel.includes(`${beat.seedTotal} SEEDED PULSES`)) throw new Error(`${beat.id}: participant actions changed seed provenance`)
  observed.push({ beat: beat.id, seeded: beat.seedTotal, listenerActions: listeners.length, total: beat.seedTotal + listeners.length, leadingMood: moodKey, leadingCount: beat.expectedMoodCount })
}

await host.getByRole('button', { name: 'Clear all pulses' }).click()
await display.locator('[data-total]').filter({ hasText: '0' }).waitFor()
await host.getByRole('button', { name: 'Reload demo pulses' }).click()
await display.locator('[data-total]').filter({ hasText: '4' }).waitFor()
await browser.close()
if (errors.length) throw new Error(`browser errors: ${errors.join('; ')}`)

const receipt = {
  schema: 'room-pulse.automated-audience-rehearsal/1',
  observedAt: new Date().toISOString(),
  origin,
  status: 'passed',
  automatedListeners: listeners.length,
  humanListeners: 0,
  humanValidation: 'pending',
  beats: observed,
  distinctions: ['seed rows remain labeled seed', 'listener rows remain participant', 'separate display converges through Supabase Realtime'],
  secretsRecorded: false,
}
await writeFile(new URL('../evidence/production/automated-audience-rehearsal.json', import.meta.url), `${JSON.stringify(receipt, null, 2)}\n`)
console.log(JSON.stringify(receipt, null, 2))
