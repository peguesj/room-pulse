export const PULSE_OPTIONS = Object.freeze([
  { id: "spark", label: "Spark", glyph: "✦" },
  { id: "curious", label: "Curious", glyph: "?" },
  { id: "stuck", label: "Stuck", glyph: "…" },
]);

const VALID_MOODS = new Set(PULSE_OPTIONS.map(({ id }) => id));
const SEED_EVENTS = Object.freeze([
  { id: "seed-1", mood: "curious", message: "Where does this go next?", createdAt: "2026-12-10T19:00:00.000Z" },
  { id: "seed-2", mood: "spark", message: "That clicked.", createdAt: "2026-12-10T19:00:01.000Z" },
  { id: "seed-3", mood: "stuck", message: "One beat behind.", createdAt: "2026-12-10T19:00:02.000Z" },
  { id: "seed-4", mood: "spark", message: "Keep going.", createdAt: "2026-12-10T19:00:03.000Z" },
]);
const MAX_EVENTS = 400;

function normalize(event) {
  if (!event || !VALID_MOODS.has(event.mood)) return null;
  return {
    id: String(event.id),
    mood: event.mood,
    message: String(event.message ?? "").trim().slice(0, 120),
    createdAt: String(event.createdAt ?? event.created_at),
  };
}

export function aggregatePulses(events) {
  const valid = events.map(normalize).filter(Boolean);
  const counts = { spark: 0, curious: 0, stuck: 0 };
  for (const event of valid) counts[event.mood] += 1;
  return { events: valid, counts, total: valid.length, latest: valid.at(-1) ?? null };
}

function createEmitter(initial) {
  let events = initial.map(normalize).filter(Boolean);
  const listeners = new Set();
  const getSnapshot = () => aggregatePulses(events);
  const emit = () => listeners.forEach((listener) => listener(getSnapshot()));
  return {
    get events() { return events; },
    getSnapshot,
    replace(next) { events = next.map(normalize).filter(Boolean); emit(); },
    append(next) {
      const event = normalize(next);
      if (!event || events.some(({ id }) => id === event.id)) return;
      events = [...events, event].slice(-MAX_EVENTS);
      emit();
    },
    subscribe(listener) { listeners.add(listener); listener(getSnapshot()); return () => listeners.delete(listener); },
  };
}

function randomId(cryptoObject = globalThis.crypto) {
  return cryptoObject?.randomUUID?.() ?? `local-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function resolveRoomCode(options, env) {
  if (options.roomCode) return options.roomCode;
  const fromUrl = options.url?.searchParams?.get("room")
    ?? (globalThis.location?.search
      ? new URLSearchParams(globalThis.location.search).get("room")
      : null);
  return fromUrl || env.VITE_ROOM_CODE || "builder-day";
}

function demoStore({ roomCode, storage, broadcastFactory, now, cryptoObject }) {
  const storageKey = `room-pulse:${roomCode}:events:v1`;
  const read = () => {
    try {
      const parsed = JSON.parse(storage?.getItem(storageKey) ?? "null");
      if (Array.isArray(parsed)) return parsed;
    } catch { /* seeded fallback below */ }
    return SEED_EVENTS.map((event) => ({ ...event }));
  };
  const emitter = createEmitter(read());
  const channel = broadcastFactory?.(`room-pulse:${roomCode}:v1`) ?? null;
  const persist = () => {
    try { storage?.setItem(storageKey, JSON.stringify(emitter.events)); } catch { /* in-memory still works */ }
  };
  const receive = ({ data }) => data?.type === "pulse" && emitter.append(data.event);
  channel?.addEventListener?.("message", receive);

  const append = (mood, message) => {
    if (!VALID_MOODS.has(mood)) throw new Error("Choose a valid pulse.");
    const event = { id: randomId(cryptoObject), mood, message, createdAt: now().toISOString() };
    emitter.append(event); persist(); channel?.postMessage?.({ type: "pulse", event });
    return event;
  };

  return {
    mode: "demo", roomCode, getSnapshot: emitter.getSnapshot, subscribe: emitter.subscribe,
    async submit({ mood, message = "" }) { return append(mood, message); },
    async injectDemoPulse() {
      const moods = ["spark", "curious", "stuck"];
      const mood = moods[emitter.events.length % moods.length];
      return append(mood, { spark: "That landed.", curious: "Tell me more.", stuck: "Pause here." }[mood]);
    },
    async resetDemo() { emitter.replace(SEED_EVENTS.map((event) => ({ ...event }))); persist(); },
    async destroy() { channel?.removeEventListener?.("message", receive); channel?.close?.(); },
  };
}

async function supabaseStore({ roomCode, url, key, createClient }) {
  const client = createClient(url, key);
  const columns = "id,mood,message,created_at";
  const { data, error } = await client.from("pulses").select(columns).eq("room_code", roomCode).order("created_at", { ascending: true }).limit(MAX_EVENTS);
  if (error) throw new Error(`Could not load Room Pulse: ${error.message}`);
  const emitter = createEmitter((data ?? []).map((row) => ({ ...row, createdAt: row.created_at })));
  const channel = client.channel(`room-pulse:${roomCode}`).on(
    "postgres_changes",
    { event: "INSERT", schema: "public", table: "pulses", filter: `room_code=eq.${roomCode}` },
    ({ new: row }) => emitter.append({ ...row, createdAt: row.created_at }),
  ).subscribe();

  const submit = async ({ mood, message = "" }) => {
    if (!VALID_MOODS.has(mood)) throw new Error("Choose a valid pulse.");
    const { data: row, error: insertError } = await client.from("pulses")
      .insert({ room_code: roomCode, mood, message: String(message).trim().slice(0, 120) })
      .select(columns).single();
    if (insertError) throw new Error(`Your pulse did not land: ${insertError.message}`);
    const event = { ...row, createdAt: row.created_at };
    emitter.append(event);
    return normalize(event);
  };

  return {
    mode: "supabase", roomCode, getSnapshot: emitter.getSnapshot, subscribe: emitter.subscribe, submit,
    async injectDemoPulse() { return submit({ mood: "spark", message: "Demo pulse" }); },
    async resetDemo() {},
    async destroy() { await channel.unsubscribe(); await client.removeChannel(channel); },
  };
}

export async function createPulseStore(options = {}) {
  const env = options.env ?? import.meta.env ?? {};
  const roomCode = resolveRoomCode(options, env);
  const url = options.supabaseUrl ?? env.VITE_SUPABASE_URL;
  const key = options.supabaseKey ?? env.VITE_SUPABASE_PUBLISHABLE_KEY ?? env.VITE_SUPABASE_ANON_KEY;
  if (url && key) {
    const createClient = options.createClient ?? (await import("@supabase/supabase-js")).createClient;
    return supabaseStore({ roomCode, url, key, createClient });
  }
  return demoStore({
    roomCode,
    storage: options.storage ?? globalThis.localStorage,
    broadcastFactory: options.broadcastFactory ?? (globalThis.BroadcastChannel ? (name) => new BroadcastChannel(name) : null),
    now: options.now ?? (() => new Date()),
    cryptoObject: options.cryptoObject,
  });
}
