import QRCode from 'qrcode'
import './style.css'
import { createPulseStore } from './lib/pulse-store.js'

const MOODS = {
  spark: { label: 'Spark', glyph: '✦', hint: 'I’m lit up' },
  curious: { label: 'Curious', glyph: '?', hint: 'Tell me more' },
  stuck: { label: 'Stuck', glyph: '↯', hint: 'I lost the thread' },
}

const app = document.querySelector('#app')
const params = new URLSearchParams(location.search)
const displayMode = params.get('view') === 'display'
const store = await createPulseStore()
const participantUrl = new URL(location.href)
participantUrl.search = `?room=${encodeURIComponent(store.roomCode)}`
const displayUrl = new URL(participantUrl)
displayUrl.searchParams.set('view', 'display')
document.querySelector('.skip-link').hidden = displayMode

app.innerHTML = `
  <div class="signal-field" aria-hidden="true"></div>
  <header class="topline">
    <a class="wordmark" href="${displayMode ? participantUrl.href : displayUrl.href}" aria-label="Room Pulse home">
      <span class="status-mark ${store.mode === 'supabase' ? 'is-live' : 'is-demo'}"></span> ROOM / PULSE
    </a>
    <div class="room-meta">
      <span>ROOM ${store.roomCode}</span>
      <span class="mode-badge" data-mode>${store.mode === 'supabase' ? 'LIVE' : 'DEMO SIGNAL'}</span>
    </div>
  </header>

  <section class="stage ${displayMode ? 'is-display' : ''}">
    <div class="stage-copy">
      <p class="eyebrow">THE ROOM IS SAYING</p>
      <h1 data-dominant-label>Waiting for a pulse</h1>
      <p class="stage-note" data-stage-note>Tap a signal. Watch the room move.</p>
    </div>
    <div class="meter" role="img" aria-label="Room pulse distribution" data-meter-label>
      <div class="meter-segment spark" data-meter="spark"><span>SPARK</span><strong data-count="spark">0</strong></div>
      <div class="meter-segment curious" data-meter="curious"><span>CURIOUS</span><strong data-count="curious">0</strong></div>
      <div class="meter-segment stuck" data-meter="stuck"><span>STUCK</span><strong data-count="stuck">0</strong></div>
    </div>
    <div class="ticker" aria-live="polite" data-ticker>No signals yet · be first</div>
    <aside class="display-join" ${displayMode ? '' : 'hidden'}>
      <div><span>JOIN ROOM ${store.roomCode}</span><strong>Scan to move the signal</strong></div>
      <canvas data-qr width="168" height="168" aria-label="QR code for the Room Pulse participant link"></canvas>
    </aside>
  </section>

  <section class="control-deck" ${displayMode ? 'hidden' : ''}>
    <div class="prompt-block">
      <p class="eyebrow">YOUR SIGNAL</p>
      <h2>Where are you right now?</h2>
    </div>
    <form id="pulse-actions" class="pulse-form">
      <fieldset>
        <legend class="sr-only">Choose one reaction</legend>
        <div class="pulse-grid">
          ${Object.entries(MOODS).map(([key, mood]) => `
            <button class="pulse-button ${key}" type="button" data-pulse="${key}">
              <span class="pulse-glyph" aria-hidden="true">${mood.glyph}</span>
              <span><strong>${mood.label}</strong><small>${mood.hint}</small></span>
            </button>`).join('')}
        </div>
      </fieldset>
      <label class="message-field">
        <span>Optional: put it in five words</span>
        <input name="message" maxlength="60" placeholder="The demo just clicked" autocomplete="off" />
      </label>
      <p class="form-status" role="status" data-form-status>Choose a signal to send.</p>
    </form>
    <aside class="join-panel">
      <div>
        <p class="eyebrow">BRING IN THE ROOM</p>
        <h2>Scan. Tap. Shift the signal.</h2>
        <p>Open the participant view on any phone. No account required.</p>
        <button class="text-button" type="button" data-copy>Copy invite link</button>
      </div>
      <canvas data-qr width="168" height="168" aria-label="QR code for the Room Pulse participant link"></canvas>
    </aside>
  </section>

  <footer class="footer">
    <span><b data-total>0</b> pulses in this room</span>
    <div class="footer-actions">
      <button type="button" data-demo ${displayMode ? '' : 'hidden'}>Add demo pulse</button>
      <a href="${displayMode ? participantUrl.href : displayUrl.href}">${displayMode ? 'Participant view' : 'Open display view'} ↗</a>
    </div>
  </footer>
`

document.querySelectorAll('[data-qr]').forEach((canvas) => {
  QRCode.toCanvas(canvas, participantUrl.href, {
    width: 168,
    margin: 1,
    color: { dark: '#120f18ff', light: '#f7f2e8ff' },
  }).catch(() => {})
})

document.querySelectorAll('[data-pulse]').forEach((button) => {
  button.addEventListener('click', async () => {
    const status = document.querySelector('[data-form-status]')
    const message = document.querySelector('input[name="message"]').value.trim()
    status.textContent = 'Sending your signal…'
    const pulseButtons = [...document.querySelectorAll('[data-pulse]')]
    pulseButtons.forEach((pulseButton) => { pulseButton.disabled = true })
    try {
      await store.submit({ mood: button.dataset.pulse, message })
      status.textContent = `${MOODS[button.dataset.pulse].label} sent. The room moved.`
      document.querySelector('input[name="message"]').value = ''
    } catch (error) {
      status.textContent = error?.message || 'Signal missed. Try again.'
    } finally {
      pulseButtons.forEach((pulseButton) => { pulseButton.disabled = false })
    }
  })
})

document.querySelector('[data-demo]')?.addEventListener('click', () => store.injectDemoPulse())
document.querySelector('[data-copy]')?.addEventListener('click', async (event) => {
  await navigator.clipboard.writeText(participantUrl.href)
  event.currentTarget.textContent = 'Invite link copied'
})

function render(snapshot) {
  const total = Math.max(snapshot.total, 1)
  for (const key of Object.keys(MOODS)) {
    const count = snapshot.counts[key] || 0
    document.querySelector(`[data-count="${key}"]`).textContent = count
    document.querySelector(`[data-meter="${key}"]`).style.setProperty('--share', `${Math.max((count / total) * 100, snapshot.total ? 8 : 33.333)}%`)
  }
  document.querySelector('[data-total]').textContent = snapshot.total
  document.querySelector('[data-meter-label]').setAttribute('aria-label', `Room pulse distribution: ${snapshot.counts.spark} spark, ${snapshot.counts.curious} curious, ${snapshot.counts.stuck} stuck`)
  const dominant = Object.keys(MOODS).sort((a, b) => snapshot.counts[b] - snapshot.counts[a])[0]
  document.querySelector('[data-dominant-label]').textContent = snapshot.total ? `${MOODS[dominant].label} is leading` : 'Waiting for a pulse'
  document.querySelector('[data-stage-note]').textContent = snapshot.total ? `${snapshot.total} ${snapshot.total === 1 ? 'person has' : 'people have'} moved the room.` : 'Tap a signal. Watch the room move.'
  document.querySelector('[data-ticker]').textContent = snapshot.latest?.message || (snapshot.latest ? `New ${MOODS[snapshot.latest.mood].label.toLowerCase()} signal received` : 'No signals yet · be first')
  document.body.dataset.dominant = snapshot.total ? dominant : 'idle'
}

store.subscribe(render)
addEventListener('beforeunload', () => store.destroy(), { once: true })
