export const PULSE_OPTIONS = Object.freeze([
  { id: 'spark', label: 'Spark', glyph: '✦' },
  { id: 'curious', label: 'Curious', glyph: '?' },
  { id: 'stuck', label: 'Stuck', glyph: '…' },
])

export const DEFAULT_QUESTION = 'Where are you right now?'

export const SPEAKER_BEATS = Object.freeze([
  {
    id: 'curiosity-introduction',
    label: '1 · Curiosity / introduction',
    question: 'What are you curious about right now?',
    line: 'Before I explain anything, scan the code and tell the room where your attention is.',
    expected: 'Curious leads while the audience joins.',
    distribution: { spark: 2, curious: 6, stuck: 1 },
  },
  {
    id: 'tension-confusion',
    label: '2 · Tension / confusion',
    question: 'Where did I lose you?',
    line: 'Now imagine the explanation gets dense. Tap the signal you would send me before you disengage.',
    expected: 'Stuck rises and gives the presenter a visible recovery cue.',
    distribution: { spark: 1, curious: 2, stuck: 6 },
  },
  {
    id: 'reveal-spark',
    label: '3 · Reveal / spark',
    question: 'What just clicked?',
    line: 'Here is the reveal: every tap is stored in Supabase Postgres and pushed to this screen with Realtime.',
    expected: 'Spark takes the lead at the technical reveal.',
    distribution: { spark: 7, curious: 2, stuck: 1 },
  },
  {
    id: 'decision-curiosity',
    label: '4 · Decision / curiosity',
    question: 'Should we go deeper, move on, or pause?',
    line: 'The room has spoken. Should we go deeper, move on, or pause?',
    expected: 'Curious leads into the closing decision.',
    distribution: { spark: 3, curious: 5, stuck: 2 },
  },
])

const SPEAKER_BEAT_BY_ID = new Map(SPEAKER_BEATS.map((beat) => [beat.id, beat]))

const VALID_MOODS = new Set(PULSE_OPTIONS.map(({ id }) => id))
const SEED_EVENTS = Object.freeze([
  { id: 'seed-1', mood: 'curious', message: 'Where does this go next?', source: 'seed', createdAt: '2026-12-10T19:00:00.000Z' },
  { id: 'seed-2', mood: 'spark', message: 'That clicked.', source: 'seed', createdAt: '2026-12-10T19:00:01.000Z' },
  { id: 'seed-3', mood: 'stuck', message: 'One beat behind.', source: 'seed', createdAt: '2026-12-10T19:00:02.000Z' },
  { id: 'seed-4', mood: 'spark', message: 'Keep going.', source: 'seed', createdAt: '2026-12-10T19:00:03.000Z' },
])
const MAX_EVENTS = 400

function normalizeEvent(event) {
  if (!event || !VALID_MOODS.has(event.mood)) return null
  return {
    id: String(event.id),
    mood: event.mood,
    message: String(event.message ?? '').trim().slice(0, 120),
    source: event.source === 'seed' ? 'seed' : 'participant',
    createdAt: String(event.createdAt ?? event.created_at),
  }
}

function normalizeRoom(room = {}) {
  return {
    question: String(room.question || DEFAULT_QUESTION).trim().slice(0, 140),
    resultsVisible: room.resultsVisible ?? room.results_visible ?? true,
    acceptingPulses: room.acceptingPulses ?? room.accepting_pulses ?? true,
    updatedAt: String(room.updatedAt ?? room.updated_at ?? new Date(0).toISOString()),
  }
}

export function aggregatePulses(events, room = {}) {
  const valid = events.map(normalizeEvent).filter(Boolean)
  const counts = { spark: 0, curious: 0, stuck: 0 }
  for (const event of valid) counts[event.mood] += 1
  return {
    events: valid,
    counts,
    total: valid.length,
    latest: valid.at(-1) ?? null,
    seededTotal: valid.filter(({ source }) => source === 'seed').length,
    room: normalizeRoom(room),
  }
}

function createEmitter(initialEvents, initialRoom) {
  let events = initialEvents.map(normalizeEvent).filter(Boolean)
  let room = normalizeRoom(initialRoom)
  const listeners = new Set()
  const getSnapshot = () => aggregatePulses(events, room)
  const emit = () => listeners.forEach((listener) => listener(getSnapshot()))
  return {
    get events() { return events },
    get room() { return room },
    getSnapshot,
    replaceEvents(next) { events = next.map(normalizeEvent).filter(Boolean); emit() },
    replaceRoom(next) { room = normalizeRoom(next); emit() },
    notify() { emit() },
    append(next) {
      const event = normalizeEvent(next)
      if (!event || events.some(({ id }) => id === event.id)) return
      events = [...events, event].slice(-MAX_EVENTS)
      emit()
    },
    remove(id) {
      const next = events.filter((event) => event.id !== String(id))
      if (next.length === events.length) return
      events = next
      emit()
    },
    subscribe(listener) { listeners.add(listener); listener(getSnapshot()); return () => listeners.delete(listener) },
  }
}

function randomId(cryptoObject = globalThis.crypto) {
  return cryptoObject?.randomUUID?.() ?? `local-${Date.now()}-${Math.random().toString(16).slice(2)}`
}

function resolveRoomCode(options, env) {
  if (options.roomCode) return options.roomCode
  const fromUrl = options.url?.searchParams?.get('room')
    ?? (globalThis.location?.search ? new URLSearchParams(globalThis.location.search).get('room') : null)
  return fromUrl || env.VITE_ROOM_CODE || 'builder-day'
}

function demoStore({ roomCode, storage, broadcastFactory, now, cryptoObject }) {
  const storageKey = `room-pulse:${roomCode}:state:v2`
  const read = () => {
    try {
      const parsed = JSON.parse(storage?.getItem(storageKey) ?? 'null')
      if (parsed && Array.isArray(parsed.events)) return { events: parsed.events, room: parsed.room }
      // Migrate the prototype's event-only local record.
      const legacy = JSON.parse(storage?.getItem(`room-pulse:${roomCode}:events:v1`) ?? 'null')
      if (Array.isArray(legacy)) return { events: legacy, room: {} }
    } catch { /* use seeded fallback */ }
    return { events: SEED_EVENTS.map((event) => ({ ...event })), room: {} }
  }
  const initial = read()
  const emitter = createEmitter(initial.events, initial.room)
  const channel = broadcastFactory?.(`room-pulse:${roomCode}:v2`) ?? null
  const persist = () => {
    try { storage?.setItem(storageKey, JSON.stringify({ events: emitter.events, room: emitter.room })) } catch { /* memory remains usable */ }
  }
  const receive = ({ data }) => {
    if (data?.type === 'pulse') emitter.append(data.event)
    if (data?.type === 'room') emitter.replaceRoom(data.room)
    if (data?.type === 'reset') emitter.replaceEvents(data.events || [])
  }
  channel?.addEventListener?.('message', receive)

  const append = (mood, message, source = 'participant') => {
    if (!emitter.room.acceptingPulses) throw new Error('This room is paused. Wait for the host to reopen the pulse.')
    if (!VALID_MOODS.has(mood)) throw new Error('Choose a valid pulse.')
    const event = { id: randomId(cryptoObject), mood, message, source: source === 'seed' ? 'seed' : 'participant', createdAt: now().toISOString() }
    emitter.append(event); persist(); channel?.postMessage?.({ type: 'pulse', event })
    return event
  }
  const updateRoom = (patch) => {
    const room = { ...emitter.room, ...patch, updatedAt: now().toISOString() }
    emitter.replaceRoom(room); persist(); channel?.postMessage?.({ type: 'room', room })
    return room
  }
  const replaceEvents = (events) => {
    emitter.replaceEvents(events); persist(); channel?.postMessage?.({ type: 'reset', events })
  }
  const loadSpeakerBeat = (beatId) => {
    const beat = SPEAKER_BEAT_BY_ID.get(beatId)
    if (!beat) throw new Error('Choose a valid speaker beat.')
    let offset = 0
    const events = Object.entries(beat.distribution).flatMap(([mood, count]) => Array.from({ length: count }, (_, index) => ({
      id: `beat-${beat.id}-${mood}-${index + 1}`,
      mood,
      message: index === 0 ? beat.expected : '',
      source: 'seed',
      createdAt: new Date(Date.UTC(2026, 11, 10, 20, 0, offset++)).toISOString(),
    })))
    replaceEvents(events)
    updateRoom({ question: beat.question, resultsVisible: true, acceptingPulses: true })
    return beat
  }

  return {
    mode: 'demo', connectionStatus: 'demo', roomCode, roomExists: true,
    getSnapshot: emitter.getSnapshot,
    subscribe: emitter.subscribe,
    async submit({ mood, message = '' }) { return append(mood, message) },
    async injectDemoPulse() {
      const moods = ['spark', 'curious', 'stuck']
      const mood = moods[emitter.events.length % moods.length]
      return append(mood, { spark: 'That landed.', curious: 'Tell me more.', stuck: 'Pause here.' }[mood], 'seed')
    },
    async updateQuestion(question) { return updateRoom({ question: String(question).trim().slice(0, 140) || DEFAULT_QUESTION }) },
    async setResultsVisible(resultsVisible) { return updateRoom({ resultsVisible: Boolean(resultsVisible) }) },
    async setAcceptingPulses(acceptingPulses) { return updateRoom({ acceptingPulses: Boolean(acceptingPulses) }) },
    async clearPulses() { replaceEvents([]) },
    async resetDemo() { replaceEvents(SEED_EVENTS.map((event) => ({ ...event }))); updateRoom({ question: DEFAULT_QUESTION, resultsVisible: true, acceptingPulses: true }) },
    async loadSpeakerBeat(beatId) { return loadSpeakerBeat(beatId) },
    async createRoom() { return emitter.room },
    async authorizeHost(hostCode) {
      if (String(hostCode || '').length < 8) throw new Error('Enter an 8+ character rehearsal code.')
      return true
    },
    async destroy() { channel?.removeEventListener?.('message', receive); channel?.close?.() },
  }
}

async function supabaseStore({ roomCode, url, key, createClient }) {
  const client = createClient(url, key)
  const eventColumns = 'id,mood,message,source,created_at'
  const roomColumns = 'room_code,question,results_visible,accepting_pulses,updated_at'
  const [{ data: pulses, error: pulseError }, { data: roomRow, error: roomError }] = await Promise.all([
    client.from('pulses').select(eventColumns).eq('room_code', roomCode).order('created_at', { ascending: true }).limit(MAX_EVENTS),
    client.from('rooms').select(roomColumns).eq('room_code', roomCode).maybeSingle(),
  ])
  if (pulseError) throw new Error(`Could not load Room Pulse: ${pulseError.message}`)
  if (roomError) throw new Error(`Could not load the room: ${roomError.message}`)
  let roomExists = Boolean(roomRow)
  const emitter = createEmitter((pulses ?? []).map((row) => ({ ...row, createdAt: row.created_at })), roomRow || {})

  let connectionStatus = 'connecting'
  const channel = client.channel(`room-pulse:${roomCode}`)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'pulses', filter: `room_code=eq.${roomCode}` }, ({ new: row }) => emitter.append({ ...row, createdAt: row.created_at }))
    .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'pulses', filter: `room_code=eq.${roomCode}` }, ({ old: row }) => emitter.remove(row.id))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'rooms', filter: `room_code=eq.${roomCode}` }, ({ new: row }) => {
      if (row?.room_code === roomCode) { roomExists = true; emitter.replaceRoom(row) }
    })
    .subscribe((status) => { connectionStatus = status === 'SUBSCRIBED' ? 'live' : status.toLowerCase(); emitter.notify() })

  const submit = async ({ mood, message = '' }) => {
    if (!roomExists) throw new Error(`Room “${roomCode}” does not exist yet.`)
    if (!emitter.room.acceptingPulses) throw new Error('This room is paused. Wait for the host to reopen the pulse.')
    if (!VALID_MOODS.has(mood)) throw new Error('Choose a valid pulse.')
    const { data: row, error } = await client.from('pulses')
      .insert({ room_code: roomCode, mood, message: String(message).trim().slice(0, 120) })
      .select(eventColumns).single()
    if (error) throw new Error(`Your pulse did not land: ${error.message}`)
    const event = { ...row, createdAt: row.created_at }
    emitter.append(event)
    return normalizeEvent(event)
  }
  const hostRpc = async (action, hostCode, payload = {}) => {
    const { data, error } = await client.rpc('room_host_action', {
      p_room_code: roomCode,
      p_host_code: hostCode,
      p_action: action,
      p_payload: payload,
    })
    if (error) throw new Error(error.message.includes('host') ? 'Host code rejected.' : `Host action failed: ${error.message}`)
    return data
  }
  const reload = async () => {
    const [{ data: events }, { data: room }] = await Promise.all([
      client.from('pulses').select(eventColumns).eq('room_code', roomCode).order('created_at', { ascending: true }).limit(MAX_EVENTS),
      client.from('rooms').select(roomColumns).eq('room_code', roomCode).single(),
    ])
    emitter.replaceEvents((events ?? []).map((row) => ({ ...row, createdAt: row.created_at })))
    if (room) { roomExists = true; emitter.replaceRoom(room) }
  }

  return {
    mode: 'supabase', get connectionStatus() { return connectionStatus }, get roomExists() { return roomExists }, roomCode,
    getSnapshot: emitter.getSnapshot,
    subscribe: emitter.subscribe,
    submit,
    async injectDemoPulse() { return submit({ mood: 'spark', message: 'Demo pulse' }) },
    async createRoom(hostCode, question = DEFAULT_QUESTION) {
      const { error } = await client.rpc('create_room', { p_room_code: roomCode, p_host_code: hostCode, p_question: question })
      if (error) throw new Error(`Could not create room: ${error.message}`)
      await reload()
      return emitter.room
    },
    async authorizeHost(hostCode) { await hostRpc('authorize', hostCode); return true },
    async updateQuestion(question, hostCode) { await hostRpc('question', hostCode, { question }); await reload() },
    async setResultsVisible(value, hostCode) { await hostRpc('results', hostCode, { value }); await reload() },
    async setAcceptingPulses(value, hostCode) { await hostRpc('accepting', hostCode, { value }); await reload() },
    async clearPulses(hostCode) { await hostRpc('clear', hostCode); await reload() },
    async resetDemo(hostCode) { await hostRpc('seed', hostCode); await reload() },
    async loadSpeakerBeat(beatId, hostCode) {
      if (!SPEAKER_BEAT_BY_ID.has(beatId)) throw new Error('Choose a valid speaker beat.')
      await hostRpc('beat', hostCode, { beat: beatId })
      await reload()
      return SPEAKER_BEAT_BY_ID.get(beatId)
    },
    async destroy() { await channel.unsubscribe(); await client.removeChannel(channel) },
  }
}

export async function createPulseStore(options = {}) {
  const env = options.env ?? import.meta.env ?? {}
  const roomCode = resolveRoomCode(options, env)
  const url = options.supabaseUrl ?? env.VITE_SUPABASE_URL
  const key = options.supabaseKey ?? env.VITE_SUPABASE_PUBLISHABLE_KEY ?? env.VITE_SUPABASE_ANON_KEY
  if (url && key) {
    const createClient = options.createClient ?? (await import('@supabase/supabase-js')).createClient
    return supabaseStore({ roomCode, url, key, createClient })
  }
  return demoStore({
    roomCode,
    storage: options.storage ?? globalThis.localStorage,
    broadcastFactory: options.broadcastFactory ?? (globalThis.BroadcastChannel ? (name) => new BroadcastChannel(name) : null),
    now: options.now ?? (() => new Date()),
    cryptoObject: options.cryptoObject,
  })
}
