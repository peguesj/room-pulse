import assert from "node:assert/strict";
import test from "node:test";

import { PULSE_OPTIONS, SPEAKER_BEATS, aggregatePulses, createPulseStore } from "../src/lib/pulse-store.js";

function memoryStorage() {
  const values = new Map();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
}

test("aggregatePulses reports event count, mood counts, and latest", () => {
  const snapshot = aggregatePulses([
    { id: "a", mood: "spark", message: "a", createdAt: "2026-01-01T00:00:00Z" },
    { id: "b", mood: "spark", message: "b", createdAt: "2026-01-01T00:00:01Z" },
    { id: "c", mood: "curious", message: "c", createdAt: "2026-01-01T00:00:02Z" },
  ]);

  assert.equal(snapshot.total, 3);
  assert.equal(snapshot.counts.spark, 2);
  assert.equal(snapshot.latest.id, "c");
});

test("demo store seeds, publishes, persists, and validates pulses", async () => {
  const storage = memoryStorage();
  const store = await createPulseStore({
    env: {},
    storage,
    broadcastFactory: null,
    roomCode: "test-room",
    now: () => new Date("2026-12-10T20:00:00Z"),
    cryptoObject: { randomUUID: () => "pulse-7" },
  });

  assert.equal(store.mode, "demo");
  assert.equal(store.roomExists, true);
  assert.equal(store.getSnapshot().total, 4);
  assert.equal(store.getSnapshot().seededTotal, 4);
  assert.equal(store.getSnapshot().room.question, "Where are you right now?");
  let observed = 0;
  const unsubscribe = store.subscribe((snapshot) => {
    observed = snapshot.total;
  });

  const pulse = await store.submit({ mood: "stuck", message: "Pause" });
  assert.equal(pulse.id, "pulse-7");
  assert.equal(observed, 5);
  assert.equal(store.getSnapshot().counts.stuck, 2);
  assert.equal(store.getSnapshot().seededTotal, 4);
  assert.equal(store.getSnapshot().latest.source, "participant");
  await assert.rejects(() => store.submit({ mood: "invalid" }), /valid pulse/);
  await assert.rejects(() => store.authorizeHost("short"), /8\+ character/);
  assert.equal(await store.authorizeHost("rehearsal1"), true);

  const restored = await createPulseStore({ env: {}, storage, broadcastFactory: null, roomCode: "test-room" });
  assert.equal(restored.getSnapshot().total, 5);
  assert.equal(PULSE_OPTIONS.length, 3);

  await store.updateQuestion("What needs another beat?");
  assert.equal(store.getSnapshot().room.question, "What needs another beat?");
  await store.setResultsVisible(false);
  assert.equal(store.getSnapshot().room.resultsVisible, false);
  await store.setAcceptingPulses(false);
  await assert.rejects(() => store.submit({ mood: "spark" }), /paused/);
  await store.setAcceptingPulses(true);
  await store.clearPulses();
  assert.equal(store.getSnapshot().total, 0);
  await store.resetDemo();
  assert.equal(store.getSnapshot().total, 4);
  assert.equal(store.getSnapshot().room.resultsVisible, true);

  for (const beat of SPEAKER_BEATS) {
    await store.loadSpeakerBeat(beat.id);
    const staged = store.getSnapshot();
    assert.equal(staged.room.question, beat.question);
    assert.deepEqual(staged.counts, beat.distribution);
    assert.equal(staged.total, Object.values(beat.distribution).reduce((sum, count) => sum + count, 0));
    assert.equal(staged.seededTotal, staged.total);
    assert.ok(staged.events.every(({ source }) => source === "seed"));
    assert.equal(staged.room.resultsVisible, true);
    assert.equal(staged.room.acceptingPulses, true);
  }
  await assert.rejects(() => store.loadSpeakerBeat("missing-beat"), /valid speaker beat/);

  unsubscribe();
  await store.destroy();
  await restored.destroy();
});
