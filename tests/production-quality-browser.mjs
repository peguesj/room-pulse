import { chromium } from 'playwright'
import { mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const origin = process.env.ROOM_PULSE_ORIGIN || 'https://pulse.lgtm.build/'
const evidenceUrl = new URL('../evidence/production/', import.meta.url)
await mkdir(evidenceUrl, { recursive: true })

const browser = await chromium.launch({
  headless: true,
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
})
const errors = []
const badResponses = []
const results = []

async function inspect({ name, url, viewport, reducedMotion = 'no-preference' }) {
  const context = await browser.newContext({ viewport, reducedMotion })
  const page = await context.newPage()
  page.on('pageerror', (error) => errors.push(`${name}: ${error.message}`))
  page.on('console', (message) => message.type() === 'error' && errors.push(`${name}: ${message.text()}`))
  page.on('response', (response) => response.status() >= 400 && badResponses.push(`${name}: ${response.status()} ${response.url()}`))
  await page.goto(url, { waitUntil: 'networkidle' })
  await page.getByText('SUPABASE REALTIME', { exact: true }).waitFor()

  const audit = await page.evaluate(() => {
    const visible = (element) => {
      const style = getComputedStyle(element)
      const rect = element.getBoundingClientRect()
      return style.display !== 'none' && style.visibility !== 'hidden' && rect.width > 0 && rect.height > 0
    }
    const interactive = [...document.querySelectorAll('a,button,input,select,textarea,[tabindex]:not([tabindex="-1"])')].filter(visible)
    const unnamed = interactive.filter((element) => {
      const explicit = element.getAttribute('aria-label') || element.getAttribute('aria-labelledby')
      const label = element.labels?.[0]?.textContent
      return !(explicit || label || element.textContent?.trim() || element.getAttribute('title') || element.getAttribute('placeholder'))
    }).map((element) => element.outerHTML.slice(0, 180))
    const tooSmall = interactive.filter((element) => {
      const rect = element.getBoundingClientRect()
      return rect.width < 24 || rect.height < 24
    }).map((element) => ({ tag: element.tagName, text: element.textContent?.trim().slice(0, 40), width: Math.round(element.getBoundingClientRect().width), height: Math.round(element.getBoundingClientRect().height) }))
    const ids = [...document.querySelectorAll('[id]')].map((element) => element.id)
    const duplicateIds = [...new Set(ids.filter((id, index) => ids.indexOf(id) !== index))]
    return {
      title: document.title,
      lang: document.documentElement.lang,
      mainCount: document.querySelectorAll('main').length,
      h1Count: document.querySelectorAll('h1').length,
      liveRegions: document.querySelectorAll('[aria-live], [role="status"]').length,
      unnamed,
      tooSmall,
      duplicateIds,
      horizontalOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    }
  })

  if (audit.lang !== 'en') throw new Error(`${name}: document language is not en`)
  if (audit.mainCount !== 1) throw new Error(`${name}: expected one main landmark, found ${audit.mainCount}`)
  if (audit.h1Count !== 1) throw new Error(`${name}: expected one h1, found ${audit.h1Count}`)
  if (audit.liveRegions < 1) throw new Error(`${name}: no live status region`)
  if (audit.unnamed.length) throw new Error(`${name}: unnamed controls ${JSON.stringify(audit.unnamed)}`)
  if (audit.tooSmall.length) throw new Error(`${name}: controls below 24px ${JSON.stringify(audit.tooSmall)}`)
  if (audit.duplicateIds.length) throw new Error(`${name}: duplicate IDs ${audit.duplicateIds.join(', ')}`)
  if (audit.horizontalOverflow > 1) throw new Error(`${name}: horizontal overflow ${audit.horizontalOverflow}px`)

  await page.keyboard.press('Tab')
  const focused = await page.evaluate(() => {
    const element = document.activeElement
    const style = getComputedStyle(element)
    return { tag: element?.tagName, text: element?.textContent?.trim().slice(0, 60), outlineWidth: style.outlineWidth, outlineStyle: style.outlineStyle }
  })
  if (focused.outlineStyle === 'none' || focused.outlineWidth === '0px') throw new Error(`${name}: first keyboard target lacks a visible focus outline`)

  let reducedMotionDuration = null
  if (reducedMotion === 'reduce') {
    reducedMotionDuration = await page.locator('.status-mark').evaluate((element) => getComputedStyle(element).animationDuration)
    const seconds = reducedMotionDuration.endsWith('ms') ? Number.parseFloat(reducedMotionDuration) / 1000 : Number.parseFloat(reducedMotionDuration)
    if (!Number.isFinite(seconds) || seconds > 0.001) throw new Error(`${name}: reduced motion was not honored (${reducedMotionDuration})`)
  }

  results.push({ name, url, viewport, reducedMotion, reducedMotionDuration, focused, audit })
  if (name === 'participant-mobile') await page.screenshot({ path: fileURLToPath(new URL('quality-mobile.png', evidenceUrl)), fullPage: true })
  await context.close()
}

await inspect({ name: 'participant-mobile', url: `${origin}?room=builder-day`, viewport: { width: 390, height: 844 } })
await inspect({ name: 'participant-desktop', url: `${origin}?room=builder-day`, viewport: { width: 1440, height: 1000 } })
await inspect({ name: 'display-wide', url: `${origin}?room=builder-day&view=display`, viewport: { width: 1920, height: 1080 }, reducedMotion: 'reduce' })
await inspect({ name: 'host-auth-mobile', url: `${origin}?room=builder-day&view=host`, viewport: { width: 390, height: 844 } })

await browser.close()
if (errors.length) throw new Error(`browser errors: ${errors.join('; ')}`)
if (badResponses.length) throw new Error(`bad responses: ${badResponses.join('; ')}`)

const receipt = {
  schema: 'room-pulse.production-quality/1',
  observedAt: new Date().toISOString(),
  origin,
  status: 'passed',
  checks: ['mobile and desktop responsive layout', 'no horizontal overflow', 'named interactive controls', '24px minimum targets', 'unique IDs', 'landmarks and heading', 'live status regions', 'visible keyboard focus', 'reduced motion', 'zero browser errors or bad responses'],
  surfaces: results,
}
await writeFile(new URL('quality.json', evidenceUrl), `${JSON.stringify(receipt, null, 2)}\n`)
console.log(JSON.stringify(receipt, null, 2))
