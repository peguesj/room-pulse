import { chromium } from 'playwright'

const browser = await chromium.launch({ headless: true, executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' })
const context = await browser.newContext({ viewport: { width: 1280, height: 900 } })
const room = `competition-${Date.now()}`
const origin = 'http://127.0.0.1:4173/'
const host = await context.newPage()
const participant = await context.newPage()
const display = await context.newPage()
const errors = []
for (const page of [host, participant, display]) {
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()))
}

await host.goto(`${origin}?room=${room}&view=host`, { waitUntil: 'networkidle' })
if (await host.locator('[data-host-controls]').isVisible()) throw new Error('host controls unlocked before separate authentication')
await host.locator('input[name="hostCode"]').fill('rehearsal1')
await host.getByRole('button', { name: 'Unlock host controls' }).click()
await host.locator('[data-host-controls]').waitFor({ state: 'visible' })
await host.getByRole('button', { name: /Load “Should we go deeper/ }).click()
await host.locator('input[name="question"]').waitFor()
if (await host.locator('input[name="question"]').inputValue() !== 'Should we go deeper, move on, or pause?') throw new Error('competition cue did not load')

await Promise.all([
  participant.goto(`${origin}?room=${room}`, { waitUntil: 'networkidle' }),
  display.goto(`${origin}?room=${room}&view=display`, { waitUntil: 'networkidle' }),
])
await participant.getByRole('heading', { name: 'Should we go deeper, move on, or pause?' }).waitFor()
if (!(await display.locator('.display-join canvas[data-qr="guest"]').isVisible())) throw new Error('display Guest QR missing')
if (!(await display.locator('.display-join canvas[data-qr="host"]').isVisible())) throw new Error('display Host QR missing')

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

await host.locator('input[name="question"]').fill('One last signal before we close?')
await host.getByRole('button', { name: 'Update question' }).click()
await participant.getByRole('heading', { name: 'One last signal before we close?' }).waitFor()

await host.getByRole('button', { name: 'Clear all pulses' }).click()
await display.locator('[data-total]').filter({ hasText: '0' }).waitFor()
await host.getByRole('button', { name: 'Reload demo pulses' }).click()
await display.locator('[data-total]').filter({ hasText: '4' }).waitFor()

await browser.close()
if (errors.length) throw new Error(`browser errors: ${errors.join('; ')}`)
console.log(JSON.stringify({
  schema: 'room-pulse.competition-journey/1',
  status: 'passed',
  question: 'Should we go deeper, move on, or pause?',
  roles: ['presenter', 'attendee', 'shared display'],
  gates: ['join', 'submit', 'live update', 'hide/reveal', 'pause/reopen', 'question change', 'clear/reset'],
}, null, 2))
