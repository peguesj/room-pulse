import { chromium } from 'playwright'

const browser = await chromium.launch({ headless: true, executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' })
const context = await browser.newContext({ viewport: { width: 1280, height: 900 } })
const page = await context.newPage()
const room = `product-${Date.now()}`
const errors = []
page.on('pageerror', (error) => errors.push(error.message))
page.on('console', (message) => message.type() === 'error' && errors.push(message.text()))

await page.goto(`http://127.0.0.1:4173/?room=${room}&view=host`, { waitUntil: 'networkidle' })
if (!(await page.getByRole('heading', { name: 'Host console' }).isVisible())) throw new Error('host view missing')
if (await page.locator('[data-host-controls]').isVisible()) throw new Error('demo host controls unlocked before separate authentication')
await page.locator('input[name="hostCode"]').fill('rehearsal1')
await page.getByRole('button', { name: 'Unlock host controls' }).click()
await page.locator('[data-host-controls]').waitFor({ state: 'visible' })

await page.locator('input[name="question"]').fill('What should we explore next?')
await page.getByRole('button', { name: 'Update question' }).click()
await page.getByText('Room updated.').waitFor()
await page.getByRole('button', { name: 'Hide results' }).click()
await page.getByRole('button', { name: 'Reveal results' }).waitFor()
await page.getByRole('button', { name: 'Pause responses' }).click()
await page.getByRole('button', { name: 'Reopen responses' }).waitFor()

await page.goto(`http://127.0.0.1:4173/?room=${room}`, { waitUntil: 'networkidle' })
if (!(await page.getByRole('heading', { name: 'What should we explore next?' }).isVisible())) throw new Error('question did not persist')
if (!(await page.locator('[data-results-curtain]').isVisible())) throw new Error('results curtain did not persist')
if ((await page.locator('[data-pulse-fieldset]').getAttribute('disabled')) === null) throw new Error('paused room still accepts pulses')

await page.goto(`http://127.0.0.1:4173/?room=${room}&view=display`, { waitUntil: 'networkidle' })
  if (!(await page.locator('.display-join canvas[data-qr="guest"]').isVisible())) throw new Error('display Guest QR missing')
  if (!(await page.locator('.display-join canvas[data-qr="host"]').isVisible())) throw new Error('display Host QR missing')
if (!(await page.locator('[data-results-curtain]').isVisible())) throw new Error('display leaked hidden results')

await page.goto(`http://127.0.0.1:4173/?room=${room}&view=host`, { waitUntil: 'networkidle' })
await page.locator('[data-host-controls]').waitFor({ state: 'visible' })
await page.getByRole('button', { name: 'Clear all pulses' }).click()
await page.getByText('Room updated.').waitFor()
if (await page.locator('[data-total]').textContent() !== '0') throw new Error('clear did not empty room')
await page.getByRole('button', { name: 'Reload demo pulses' }).click()
await page.getByText('Room updated.').waitFor()
if (await page.locator('[data-total]').textContent() !== '4') throw new Error('seed did not restore room')

await browser.close()
if (errors.length) throw new Error(`browser errors: ${errors.join('; ')}`)
console.log(JSON.stringify({ schema: 'room-pulse.product-browser/1', status: 'passed', flows: ['host', 'participant', 'display', 'question', 'hide-results', 'pause', 'clear', 'seed'] }, null, 2))
