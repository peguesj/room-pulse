import { chromium } from 'playwright'
import { SPEAKER_BEATS } from '../src/lib/pulse-store.js'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const browser = await chromium.launch({ headless: true, executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' })
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } })
const page = await context.newPage()
const errors = []
page.on('pageerror', (error) => errors.push(error.message))
page.on('console', (message) => message.type() === 'error' && errors.push(message.text()))
const room = `speaker-${Date.now()}`

await page.goto(`http://127.0.0.1:4173/?room=${room}&view=host`, { waitUntil: 'networkidle' })
if (!(await page.locator('[data-host-auth]').isVisible()) || await page.locator('[data-host-controls]').isVisible()) throw new Error('host route did not stay locked for separate authentication')
await page.locator('input[name="hostCode"]').fill('rehearsal1')
await page.getByRole('button', { name: 'Unlock host controls' }).click()
await page.locator('[data-host-controls]').waitFor({ state: 'visible' })
await page.getByText('Speaker-led demo · four beats').waitFor()
const runbookHref = await page.getByRole('link', { name: 'Builder Day runbook ↗' }).getAttribute('href')
if (!runbookHref.endsWith('/builder-day/')) throw new Error('public Builder Day runbook is not linked')
const guestQr = page.locator('.host-qr-setup canvas[data-qr="guest"]')
const hostQr = page.locator('.host-qr-setup canvas[data-qr="host"]')
if (!(await guestQr.isVisible()) || !(await hostQr.isVisible())) throw new Error('distinct guest and host QR codes are not visible in setup')
if ((await guestQr.getAttribute('aria-label')) !== 'Guest QR code for the public Room Pulse participant route') throw new Error('guest QR purpose is not accessible')
if (!(await hostQr.getAttribute('aria-label'))?.includes('private code not included')) throw new Error('host QR boundary is not accessible')
const [guestPixels, hostPixels] = await Promise.all([guestQr.evaluate((canvas) => canvas.toDataURL()), hostQr.evaluate((canvas) => canvas.toDataURL())])
if (guestPixels === hostPixels) throw new Error('guest and host QR codes encode the same route')
const qrTemp = mkdtempSync(join(tmpdir(), 'room-pulse-qr-'))
const decoder = fileURLToPath(new URL('./qr-decode.swift', import.meta.url))
const decodeQr = (dataUrl, name) => {
  const path = join(qrTemp, `${name}.png`)
  writeFileSync(path, Buffer.from(dataUrl.split(',')[1], 'base64'))
  return execFileSync('swift', [decoder, path], { encoding: 'utf8' }).trim()
}
const decodedGuest = new URL(decodeQr(guestPixels, 'guest'))
const decodedHost = new URL(decodeQr(hostPixels, 'host'))
rmSync(qrTemp, { recursive: true, force: true })
if (decodedGuest.searchParams.get('room') !== room || decodedGuest.searchParams.has('view')) throw new Error(`Guest QR decoded to wrong route: ${decodedGuest}`)
if (decodedHost.searchParams.get('room') !== room || decodedHost.searchParams.get('view') !== 'host') throw new Error(`Host QR decoded to wrong route: ${decodedHost}`)
for (const decoded of [decodedGuest, decodedHost]) {
  if (decoded.hash || [...decoded.searchParams].some(([key]) => /auth|code|token|key|secret|password/i.test(key))) throw new Error(`decoded QR leaked a credential: ${decoded}`)
}
const hostHref = await page.getByRole('link', { name: 'Host', exact: true }).getAttribute('href')
if (hostHref.includes('#') || hostHref.includes('host=')) throw new Error('host route leaked a credential')
for (const href of [await page.getByRole('link', { name: 'Open guest link' }).getAttribute('href'), await page.getByRole('link', { name: 'Open host login' }).getAttribute('href')]) {
  const decoded = new URL(href)
  if (decoded.hash || [...decoded.searchParams].some(([key]) => /host|auth|code|token|key/i.test(key) && key !== 'room')) throw new Error(`QR fallback URL leaked a credential: ${href}`)
}

for (const beat of SPEAKER_BEATS) {
  const card = page.locator(`[data-beat-card="${beat.id}"]`)
  if (!(await card.getByText(`“${beat.line}”`, { exact: true }).isVisible())) throw new Error(`speaker line missing for ${beat.id}`)
  if (!(await card.getByText(beat.expected, { exact: false }).isVisible())) throw new Error(`expected response missing for ${beat.id}`)
  await card.locator(`[data-speaker-beat="${beat.id}"]`).click()
  await page.getByText('Room updated.').waitFor()
  if (await page.locator('input[name="question"]').inputValue() !== beat.question) throw new Error(`question mismatch for ${beat.id}`)
  for (const [mood, count] of Object.entries(beat.distribution)) {
    if (await page.locator(`[data-count="${mood}"]`).textContent() !== String(count)) throw new Error(`${mood} distribution mismatch for ${beat.id}`)
  }
}

await browser.close()
if (errors.length) throw new Error(`browser errors: ${errors.join('; ')}`)
console.log(JSON.stringify({ schema: 'room-pulse.speaker-demo/1', status: 'passed', beats: SPEAKER_BEATS.map(({ id, question, distribution }) => ({ id, question, distribution })) }, null, 2))
