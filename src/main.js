import QRCode from 'qrcode'
import './style.css'
import { createPulseStore, DEFAULT_QUESTION, SPEAKER_BEATS } from './lib/pulse-store.js'

const MOODS = {
  spark: { label: 'Spark', glyph: '✦', hint: 'I’m lit up' },
  curious: { label: 'Curious', glyph: '?', hint: 'Tell me more' },
  stuck: { label: 'Stuck', glyph: '↯', hint: 'I lost the thread' },
}

const app = document.querySelector('#app')
const params = new URLSearchParams(location.search)
const view = params.get('view') || 'participant'
const displayMode = view === 'display'
const hostMode = view === 'host'
const store = await createPulseStore()

const urlFor = (targetView) => {
  const url = new URL(location.href)
  url.search = `?room=${encodeURIComponent(store.roomCode)}`
  if (targetView !== 'participant') url.searchParams.set('view', targetView)
  url.hash = ''
  return url
}
const participantUrl = urlFor('participant')
const displayUrl = urlFor('display')
const hostUrl = urlFor('host')
document.querySelector('.skip-link').hidden = displayMode || hostMode

const hostKey = `room-pulse:${store.roomCode}:host-code`
const fragmentHostCode = new URLSearchParams(location.hash.slice(1)).get('host')
if (fragmentHostCode) {
  sessionStorage.setItem(hostKey, fragmentHostCode)
  history.replaceState(null, '', hostUrl.href)
}
let activeHostCode = sessionStorage.getItem(hostKey) || ''
let hostAuthorized = false

app.innerHTML = `
  <div class="signal-field" aria-hidden="true"></div>
  <header class="topline">
    <a class="wordmark" href="${participantUrl.href}" aria-label="Room Pulse participant view">
      <span class="status-mark ${store.mode === 'supabase' ? 'is-connecting' : 'is-demo'}" data-status-mark></span> ROOM / PULSE
    </a>
    <nav class="view-nav" aria-label="Room views">
      <a href="${participantUrl.href}" ${view === 'participant' ? 'aria-current="page"' : ''}>Join</a>
      <a href="${displayUrl.href}" ${displayMode ? 'aria-current="page"' : ''}>Display</a>
      <a href="${hostUrl.href}" ${hostMode ? 'aria-current="page"' : ''}>Host</a>
    </nav>
    <div class="room-meta">
      <span>ROOM ${store.roomCode}</span>
      <span class="mode-badge" data-mode>${store.mode === 'supabase' ? 'SUPABASE CONNECTING' : 'DEMO SIGNAL'}</span>
    </div>
  </header>

  <section class="stage ${displayMode ? 'is-display' : ''} ${hostMode ? 'is-host' : ''}">
    <div class="stage-copy">
      <p class="eyebrow">${hostMode ? 'HOST PREVIEW' : 'THE ROOM IS SAYING'}</p>
      <h1 data-dominant-label>Waiting for a pulse</h1>
      <p class="stage-note" data-stage-note>Tap a signal. Watch the room move.</p>
    </div>
    <div class="meter-wrap">
      <div class="meter" role="img" aria-label="Room pulse distribution" data-meter-label>
        <div class="meter-segment spark" data-meter="spark"><span>SPARK</span><strong data-count="spark">0</strong></div>
        <div class="meter-segment curious" data-meter="curious"><span>CURIOUS</span><strong data-count="curious">0</strong></div>
        <div class="meter-segment stuck" data-meter="stuck"><span>STUCK</span><strong data-count="stuck">0</strong></div>
      </div>
      <div class="results-curtain" data-results-curtain hidden><span>RESULTS HELD</span><strong>The room is still responding.</strong></div>
    </div>
    <div class="ticker" aria-live="polite" data-ticker>No signals yet · be first</div>
    <aside class="display-join" ${displayMode ? '' : 'hidden'}>
      <div><span>ROOM ${store.roomCode} · TWO ROUTES</span><strong>Guests join. Hosts set the room.</strong></div>
      <div class="qr-pair" aria-label="Room setup QR codes">
        <div class="qr-card is-guest"><div><b>Guest QR</b><small>Join and send a signal</small><a href="${participantUrl.href}">Open guest link</a></div><canvas data-qr="guest" width="168" height="168" aria-label="Guest QR code for the public Room Pulse participant route"></canvas></div>
        <div class="qr-card is-host"><div><b>Host QR</b><small>Open controls · code required</small><a href="${hostUrl.href}">Open host login</a></div><canvas data-qr="host" width="168" height="168" aria-label="Host QR code for the protected Room Pulse host route; private code not included"></canvas></div>
      </div>
    </aside>
  </section>

  <section class="control-deck" ${displayMode || hostMode ? 'hidden' : ''}>
    <div class="prompt-block">
      <p class="eyebrow">1 · PICK THE CLOSEST SIGNAL</p>
      <h2 data-question>${DEFAULT_QUESTION}</h2>
    </div>
    <form id="pulse-actions" class="pulse-form">
      <fieldset data-pulse-fieldset>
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
      <canvas data-qr="guest" width="168" height="168" aria-label="Guest QR code for the public Room Pulse participant route"></canvas>
    </aside>
  </section>

  <section class="host-deck" id="host-controls" ${hostMode ? '' : 'hidden'}>
    <div class="host-heading">
      <div><p class="eyebrow">CONTROL THE ROOM</p><h2>Host console</h2></div>
      <p data-host-summary>Unlock to change the live room.</p>
    </div>
    <form class="host-auth" data-host-auth ${hostAuthorized ? 'hidden' : ''}>
      <label><span>Private host code</span><input type="password" name="hostCode" minlength="8" maxlength="128" autocomplete="current-password" required /></label>
      <button class="host-primary" type="submit">${store.roomExists ? 'Unlock host controls' : 'Create this room'}</button>
      <p role="status" data-host-auth-status>${store.mode === 'demo' ? 'Rehearsal mode: enter any 8+ character rehearsal code. It is not embedded in either QR.' : 'The code stays in this browser session and is sent only to the protected room action.'}</p>
    </form>
    <div class="host-controls" data-host-controls ${hostAuthorized ? '' : 'hidden'}>
      <details class="competition-guide" open>
        <summary>Speaker-led demo · four beats</summary>
        <p class="speaker-intro">Read each line exactly, name the expected room response, then load the beat to stage its deterministic distribution.</p>
        <div class="speaker-beats">
          ${SPEAKER_BEATS.map((beat) => `
            <article class="speaker-beat" data-beat-card="${beat.id}">
              <p class="eyebrow">${beat.label}</p>
              <h3>${beat.question}</h3>
              <blockquote>“${beat.line}”</blockquote>
              <p><b>Expected room:</b> ${beat.expected}</p>
              <p class="beat-distribution">${beat.distribution.spark} Spark · ${beat.distribution.curious} Curious · ${beat.distribution.stuck} Stuck</p>
              <button type="button" class="host-primary" data-speaker-beat="${beat.id}">${beat.id === 'decision-curiosity' ? 'Load “Should we go deeper, move on, or pause?”' : `Load beat ${beat.label.split(' · ')[0]}`}</button>
            </article>`).join('')}
        </div>
        <p class="speaker-stack"><b>Close with the stack:</b> Supabase Postgres stores the room; Realtime moves every connected screen.</p>
      </details>
      <form class="question-control" data-question-form>
        <label><span>Live question</span><input name="question" maxlength="140" required /></label>
        <button class="host-primary" type="submit">Update question</button>
      </form>
      <div class="host-action-grid">
        <button type="button" data-host-action="results">Hide results</button>
        <button type="button" data-host-action="accepting">Pause responses</button>
        <button type="button" data-host-action="seed">Reload demo pulses</button>
        <button type="button" data-host-action="clear" class="danger">Clear all pulses</button>
      </div>
      <div class="host-links">
        <a href="${displayUrl.href}" target="_blank" rel="noopener">Open presentation display ↗</a>
        <button class="text-button" type="button" data-copy>Copy participant link</button>
      </div>
      <aside class="host-qr-setup" aria-label="Rehearsal and Builder Day QR setup">
        <div><p class="eyebrow">REHEARSAL / BUILDER DAY SETUP</p><h3>Keep guest access and host control separate.</h3><p>Guest QR is public participation. Host QR opens authentication; the private host code is entered separately and is never embedded.</p></div>
        <div class="qr-pair">
          <div class="qr-card is-guest"><div><b>Guest QR</b><small>Public participant route</small><a href="${participantUrl.href}">Open guest link</a></div><canvas data-qr="guest" width="168" height="168" aria-label="Guest QR code for the public Room Pulse participant route"></canvas></div>
          <div class="qr-card is-host"><div><b>Host QR</b><small>Protected host route</small><a href="${hostUrl.href}">Open host login</a></div><canvas data-qr="host" width="168" height="168" aria-label="Host QR code for the protected Room Pulse host route; private code not included"></canvas></div>
        </div>
      </aside>
      <p class="form-status" role="status" data-host-status>Host controls ready.</p>
    </div>
  </section>

  <footer class="footer">
    <span><b data-total>0</b> pulses in this room <em class="seed-note" data-seed-note hidden>· SEED DATA</em></span>
    <div class="footer-actions">
      <button type="button" data-demo ${displayMode && store.mode === 'demo' ? '' : 'hidden'}>Add demo pulse</button>
      <a href="./atlas/">Visual Atlas ↗</a>
      <a href="./builder-day/">Builder Day runbook ↗</a>
      <a href="./field-operations/room-pulse-field-operations.ipynb" download>Field Ops notebook ↓</a>
      <a href="./artifacts/idfw/artifact-manifest.json">IDFW artifacts ↗</a>
      <a href="${displayMode ? participantUrl.href : displayUrl.href}">${displayMode ? 'Participant view' : 'Open display view'} ↗</a>
    </div>
  </footer>
`

document.querySelectorAll('[data-qr]').forEach((canvas) => {
  const encodedUrl = canvas.dataset.qr === 'host' ? hostUrl.href : participantUrl.href
  QRCode.toCanvas(canvas, encodedUrl, { width: 168, margin: 1, color: { dark: '#120f18ff', light: '#f7f2e8ff' } }).catch(() => {})
})

function setPulsePending(pending) {
  document.querySelectorAll('[data-pulse]').forEach((button) => { button.disabled = pending })
  const input = document.querySelector('input[name="message"]')
  if (input) input.disabled = pending
}

document.querySelectorAll('[data-pulse]').forEach((button) => {
  button.addEventListener('click', async () => {
    const status = document.querySelector('[data-form-status]')
    const message = document.querySelector('input[name="message"]').value.trim()
    status.textContent = 'Sending your signal…'
    setPulsePending(true)
    try {
      await store.submit({ mood: button.dataset.pulse, message })
      status.textContent = `${MOODS[button.dataset.pulse].label} sent. The room moved.`
      document.querySelector('input[name="message"]').value = ''
    } catch (error) {
      status.textContent = error?.message || 'Signal missed. Try again.'
    } finally { setPulsePending(false) }
  })
})

document.querySelector('[data-demo]')?.addEventListener('click', () => store.injectDemoPulse())
document.querySelectorAll('[data-copy]').forEach((button) => button.addEventListener('click', async (event) => {
  try { await navigator.clipboard.writeText(participantUrl.href); event.currentTarget.textContent = 'Invite link copied' }
  catch { event.currentTarget.textContent = participantUrl.href }
}))

const authForm = document.querySelector('[data-host-auth]')
authForm?.addEventListener('submit', async (event) => {
  event.preventDefault()
  const status = document.querySelector('[data-host-auth-status]')
  const code = new FormData(authForm).get('hostCode')?.toString() || ''
  status.textContent = store.roomExists ? 'Checking host code…' : 'Creating room…'
  try {
    if (store.roomExists) await store.authorizeHost(code)
    else await store.createRoom(code, DEFAULT_QUESTION)
    activeHostCode = code
    sessionStorage.setItem(hostKey, code)
    hostAuthorized = true
    authForm.hidden = true
    document.querySelector('[data-host-controls]').hidden = false
    status.textContent = 'Host controls unlocked.'
    render(store.getSnapshot())
  } catch (error) { status.textContent = error?.message || 'Host authorization failed.' }
})

document.querySelector('[data-question-form]')?.addEventListener('submit', async (event) => {
  event.preventDefault()
  await runHostAction('Updating question…', () => store.updateQuestion(new FormData(event.currentTarget).get('question'), activeHostCode))
})

document.querySelectorAll('[data-speaker-beat]').forEach((button) => button.addEventListener('click', async () => {
  const beat = SPEAKER_BEATS.find(({ id }) => id === button.dataset.speakerBeat)
  await runHostAction(`Loading ${beat.label.toLowerCase()}…`, () => store.loadSpeakerBeat(beat.id, activeHostCode))
}))

document.querySelectorAll('[data-host-action]').forEach((button) => button.addEventListener('click', async () => {
  const snapshot = store.getSnapshot()
  const actions = {
    results: ['Updating result visibility…', () => store.setResultsVisible(!snapshot.room.resultsVisible, activeHostCode)],
    accepting: ['Updating response gate…', () => store.setAcceptingPulses(!snapshot.room.acceptingPulses, activeHostCode)],
    seed: ['Loading demo pulses…', () => store.resetDemo(activeHostCode)],
    clear: ['Clearing the room…', () => store.clearPulses(activeHostCode)],
  }
  const [label, action] = actions[button.dataset.hostAction]
  await runHostAction(label, action)
}))

async function runHostAction(label, action) {
  const status = document.querySelector('[data-host-status]')
  const buttons = [...document.querySelectorAll('[data-host-controls] button')]
  status.textContent = label
  buttons.forEach((button) => { button.disabled = true })
  try { await action(); status.textContent = 'Room updated.' }
  catch (error) { status.textContent = error?.message || 'The room did not update.' }
  finally { buttons.forEach((button) => { button.disabled = false }) }
}

function render(snapshot) {
  const { room } = snapshot
  const concealResults = !room.resultsVisible && !hostMode
  const total = Math.max(snapshot.total, 1)
  for (const key of Object.keys(MOODS)) {
    const count = snapshot.counts[key] || 0
    document.querySelector(`[data-count="${key}"]`).textContent = count
    document.querySelector(`[data-meter="${key}"]`).style.setProperty('--share', `${Math.max((count / total) * 100, snapshot.total ? 8 : 33.333)}%`)
  }
  document.querySelector('[data-total]').textContent = snapshot.total
  const seedNote = document.querySelector('[data-seed-note]')
  seedNote.hidden = snapshot.seededTotal === 0
  seedNote.textContent = snapshot.seededTotal ? `· ${snapshot.seededTotal} SEEDED ${snapshot.seededTotal === 1 ? 'PULSE' : 'PULSES'}` : ''
  document.querySelector('[data-meter-label]').setAttribute('aria-label', concealResults ? 'Room pulse results are held by the host' : `Room pulse distribution: ${snapshot.counts.spark} spark, ${snapshot.counts.curious} curious, ${snapshot.counts.stuck} stuck`)
  document.querySelector('[data-meter-label]').setAttribute('aria-hidden', concealResults ? 'true' : 'false')
  document.querySelector('[data-results-curtain]').hidden = !concealResults
  const dominant = Object.keys(MOODS).sort((a, b) => snapshot.counts[b] - snapshot.counts[a])[0]
  document.querySelector('[data-dominant-label]').textContent = concealResults ? 'The signal is building' : (snapshot.total ? `${MOODS[dominant].label} is leading` : 'Waiting for a pulse')
  document.querySelector('[data-stage-note]').textContent = snapshot.total ? `${snapshot.total} ${snapshot.total === 1 ? 'person has' : 'people have'} moved the room.` : 'Tap a signal. Watch the room move.'
  document.querySelector('[data-ticker]').textContent = concealResults ? 'Results will appear when the host reveals them.' : (snapshot.latest?.message || (snapshot.latest ? `New ${MOODS[snapshot.latest.mood].label.toLowerCase()} signal received` : 'No signals yet · be first'))
  document.querySelector('[data-question]')?.replaceChildren(room.question)
  const questionInput = document.querySelector('input[name="question"]')
  if (questionInput && document.activeElement !== questionInput) questionInput.value = room.question
  const statusText = store.mode === 'demo' ? 'DEMO SIGNAL' : `SUPABASE ${store.connectionStatus === 'live' ? 'REALTIME' : String(store.connectionStatus || 'connecting').toUpperCase()}`
  document.querySelector('[data-mode]').textContent = statusText
  const statusMark = document.querySelector('[data-status-mark]')
  statusMark.className = `status-mark ${store.mode === 'demo' ? 'is-demo' : (store.connectionStatus === 'live' ? 'is-live' : 'is-connecting')}`
  document.querySelector('[data-pulse-fieldset]')?.toggleAttribute('disabled', !room.acceptingPulses || !store.roomExists)
  const formStatus = document.querySelector('[data-form-status]')
  if (formStatus && !room.acceptingPulses) formStatus.textContent = 'The host has paused responses.'
  if (formStatus && !store.roomExists) formStatus.textContent = `Room “${store.roomCode}” has not been created yet.`
  document.querySelector('[data-host-summary]')?.replaceChildren(`${snapshot.total} pulses · ${snapshot.seededTotal} seeded · results ${room.resultsVisible ? 'shown' : 'held'} · responses ${room.acceptingPulses ? 'open' : 'paused'}`)
  const resultsButton = document.querySelector('[data-host-action="results"]')
  if (resultsButton) resultsButton.textContent = room.resultsVisible ? 'Hide results' : 'Reveal results'
  const acceptingButton = document.querySelector('[data-host-action="accepting"]')
  if (acceptingButton) acceptingButton.textContent = room.acceptingPulses ? 'Pause responses' : 'Reopen responses'
  document.body.dataset.dominant = snapshot.total ? dominant : 'idle'
}

if (hostMode && activeHostCode && !hostAuthorized && store.roomExists) {
  store.authorizeHost(activeHostCode).then(() => {
    hostAuthorized = true
    authForm.hidden = true
    document.querySelector('[data-host-controls]').hidden = false
    render(store.getSnapshot())
  }).catch(() => sessionStorage.removeItem(hostKey))
}

store.subscribe(render)
addEventListener('beforeunload', () => store.destroy(), { once: true })
