# Rig topology and LGTM Gate Watch evidence

Observed 2026-12-10 15:35 America/New_York. This report keeps process presence, endpoint health, and structured telemetry separate.

## FULLY SEND IT topology

- OpenRig rig: `builder-day-full-send`
- Rig ID: `01M9GTPABYY3H8GMPJS2TESXAS`
- Source: `rig/rig.yaml`, validated by `rig spec validate`.
- Materialization: four nodes were created with `rig import --materialize-only`; no extra runtime seats were launched.
- Current native state: `stopped`, `runningCount: 0`, `nodeCount: 4`. This is topology evidence, not agent-liveness evidence.
- Discovery pod: `idea-inventory`, `ranking-framework`.
- Delivery pod: `integration-lead`, `gate-watch-coordination`.
- Both discovery nodes delegate to integration; integration delegates Gate Watch coordination.
- The main chat's native subagents are separate from this OpenRig registration. Materialization does not claim that those subagents are OpenRig seats.

The project has a prepared `.uharness/project.json` using `unh.project/1`, directive `2026-10-19.1`, contract version 1, and no declared servers. This is prepared adoption metadata only; the project is outside `/Users/jeremiah/Developer`, has not been imported into UNH, and has not passed the upgrade wizard or live adoption checks.

## Existing Garden topology

- OpenRig rig: `fullsend-garden-browser-practice`.
- Rig ID: `01M9GQ27EZQN9S78WKDZHB10E9`.
- Native snapshot: four registered and running seats, no attention count in the `rig ps` projection.
- Seats visible from the local process/topology projection: `main-lead`, `main-browser-implement`, `main-independent-check`, and `main-release-record`.
- This establishes OpenRig process/topology presence only. It does not establish current useful work, current prompt consumption, or gate completion.

## Gate Watch v1 limitation — confirmed

The installed app is `/Users/jeremiah/Applications/LGTM Gate Watch.app`, bundle `build.lgtm.fullsend.gatewatch`, version 1.0 (build 1). Its process was present as PID 49301 when sampled.

The source at commit `971020501442804838399aa48ed3db1e70b4a884` confirms single-run cardinality:

- `fullsend/native/GateWatch/GateWatch.swift` hard-codes `garden = "shared-garden-log"`.
- It watches one private directory and one `status.json` document.
- `Feed.decode` rejects any attempt other than `shared-garden-log`.
- The Atlas and review destinations are hard-coded for that attempt.
- `fullsend/operator/gate_watch.py` likewise sets `TARGET = "shared-garden-log"` and emits schema `fullsend.gate-watch/1` for that one target.

Therefore the apparent single app/run behavior is a source/data-contract limitation, not merely a selected UI filter.

## Current Garden evidence axes

### Process

- Gate Watch app process exists.
- The observer is intentionally bounded and may exit between samples; process presence is not inferred from the app or file recency.

### Endpoints

- `http://127.0.0.1:4897/range-cleanroom-atlas.php` returned HTTP 200.
- `http://127.0.0.1:4899/?view=fully-send&attempt=shared-garden-log` refused the connection in this sample.
- The unavailable review endpoint does not invalidate the separately healthy read-only Atlas.

### Structured telemetry

- `status.json` was a regular mode-0600 file owned by the current user and advanced at the observation.
- Schema: `fullsend.gate-watch/1`.
- Attempt: `shared-garden-log`.
- Observation: `2026-12-10T20:35:23.432Z`.
- Phase: `unknown`; gate: `project_selection`; gate state: `blocked`.
- Clock basis: `origin_superseded`; there is no verified run ID and no review URL.
- This is current structured gate evidence, but it does not establish an authenticated Garden start or a running official clock.

## Peer handoff

A scoped update request was delivered through OpenRig to `main-lead@fullsend-garden-browser-practice`. It asks the existing owner to add multi-run support while preserving Garden visibility, with per-run trusted status/notification state and links and separate source/build/install/live-verification evidence. OpenRig reported delivery but a stale producer-activity signal and no sender identity. A subsequent managed `rig capture` showed that seat actively investigating Gate Watch source and launch metadata, so pickup/work is observed; no explicit ACK, source change, build, installation, or live verification is yet proven.

## Required bounded change

The owning Garden lane should evolve the contract without weakening v1 trust checks:

1. Introduce an explicit bounded run registry or independent per-run documents; do not let one run overwrite another's `status.json`.
2. Key every feed, notification dedupe record, native status, Atlas link, and review link by validated run/attempt identity.
3. Preserve the Garden v1 reader or provide a reviewed migration so the existing run remains visible throughout rollout.
4. Render at least two simultaneous run cards/menu sections: Shared Garden Log and this FULLY SEND IT run once its selected app has a stable run ID.
5. Keep producer observation time, official clock basis, process presence, endpoint health, and OpenRig/Sentinel observation as independent fields.
6. Validate source, build, installed bundle, both concurrent feeds, notification isolation, and live menu behavior separately before calling the update applied.

No Garden observer, app, service, or evidence file was stopped, replaced, or mutated by this lane.
