import { chromium } from 'playwright'
import { mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const base = 'http://127.0.0.1:4173/'
const out = new URL('../evidence/browser/', import.meta.url)
await mkdir(out, { recursive: true })
const browser = await chromium.launch({
  headless: true,
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
})
const results = { checkedAt: new Date().toISOString(), checks: [], errors: [] }

async function check(name, fn) {
  try { await fn(); results.checks.push({ name, status: 'pass' }) }
  catch (error) { results.checks.push({ name, status: 'fail', error: error.message }); results.errors.push(error.stack) }
}

await check('participant desktop interaction', async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'no-preference' })
  page.on('console', (message) => message.type() === 'error' && results.errors.push(`console: ${message.text()}`))
  page.on('pageerror', (error) => results.errors.push(`page: ${error.message}`))
  await page.goto(`${base}?room=alpha`, { waitUntil: 'networkidle' })
  const displayHref = await page.getByRole('link', { name: /Open display view/ }).getAttribute('href')
  if (!displayHref?.includes('room=alpha')) throw new Error('display link dropped room code')
  const before = Number(await page.locator('[data-total]').textContent())
  await page.getByPlaceholder('The demo just clicked').fill('Browser check landed')
  await page.getByRole('button', { name: /Spark/ }).click()
  await page.getByText('Spark sent. The room moved.').waitFor()
  const after = Number(await page.locator('[data-total]').textContent())
  if (after !== before + 1) throw new Error(`expected total ${before + 1}, saw ${after}`)
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)
  if (overflow) throw new Error('desktop horizontal overflow')
  await page.screenshot({ path: fileURLToPath(new URL('participant-desktop.png', out)), fullPage: true })
  await page.close()
})

await check('participant mobile and keyboard focus', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' })
  await page.goto(base, { waitUntil: 'networkidle' })
  await page.keyboard.press('Tab')
  await page.keyboard.press('Tab')
  const focused = await page.evaluate(() => document.activeElement?.tagName)
  if (!focused) throw new Error('no keyboard focus target')
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)
  if (overflow) throw new Error('mobile horizontal overflow')
  await page.screenshot({ path: fileURLToPath(new URL('participant-mobile.png', out)), fullPage: true })
  await page.close()
})

await check('display view', async () => {
  const page = await browser.newPage({ viewport: { width: 1512, height: 982 } })
  await page.goto(`${base}?room=alpha&view=display`, { waitUntil: 'networkidle' })
  if (await page.locator('.control-deck').isVisible()) throw new Error('control deck visible in display mode')
  if (!(await page.locator('.display-join').isVisible())) throw new Error('display join dock is not visible')
  if (!(await page.locator('.display-join canvas[data-qr="guest"]').isVisible())) throw new Error('display Guest QR is not visible')
  if (!(await page.locator('.display-join canvas[data-qr="host"]').isVisible())) throw new Error('display Host QR is not visible')
  const participantHref = await page.getByRole('link', { name: /Participant view/ }).getAttribute('href')
  if (!participantHref?.includes('room=alpha')) throw new Error('participant link dropped room code')
  if (!(await page.locator('.status-mark.is-demo').isVisible())) throw new Error('demo status marker missing')
  await page.screenshot({ path: fileURLToPath(new URL('display-desktop.png', out)), fullPage: true })
  await page.close()
})

await browser.close()
await writeFile(new URL('checks.json', out), `${JSON.stringify(results, null, 2)}\n`)
console.log(JSON.stringify(results, null, 2))
if (results.checks.some(({ status }) => status === 'fail') || results.errors.length) process.exitCode = 1
