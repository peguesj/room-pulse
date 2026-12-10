# Room Pulse

Room Pulse is the reproducibly selected FULLY SEND IT build from the Supabase Builder Day idea menu. Audience members join a room, send one reaction, and watch a separate shared display shift through Supabase Realtime.

**Live app:** https://pulse.lgtm.build/

## Qualifying Supabase use

- **Database:** `rooms` and `pulses` persist the live room and audience feedback in Postgres.
- **Realtime:** participant inserts and host clear/reset actions propagate across participant, host, and display clients.
- **Row Level Security:** anonymous clients can read the public room and insert constrained pulses, but cannot mutate host-controlled room state.
- **Protected RPC:** host actions execute through a `SECURITY DEFINER` RPC after bcrypt verification against a private table that PostgREST cannot read.

The production evidence does not rely on importing the client alone. [`evidence/production/acceptance.json`](evidence/production/acceptance.json) records the exercised cross-client journey, while [`security.json`](evidence/production/security.json) records the denial cases.

## Run

```bash
npm install
cp .env.example .env
npm run dev
```

Without Supabase environment values, the app runs in a local seeded demo mode. With a project URL and publishable key, apply `supabase/schema.sql` and restart the app. The schema publishes both live tables and enables full-row DELETE payloads for filtered Realtime subscribers.

The default route is the participant view. Open `?view=display` for the shared screen and `?view=host` for protected presenter controls.

## Evidence

- Ranking notebook: `output/jupyter-notebook/builder-day-idea-ranking.ipynb`
- PDF inventory: `evidence/idea-inventory.md`
- Ranking framework: `evidence/ranking-framework.md`
- Rig/Gate Watch: `evidence/topology-and-gate-watch.md`
- Production journey: `evidence/production/acceptance.json`
- Responsive/accessibility: `evidence/production/quality.json`
- Security denials: `evidence/production/security.json`
- Process/endpoint/telemetry observability: `evidence/production/observability.json`
- Visual Atlas: https://pulse.lgtm.build/atlas/
- IDFW manifest: https://pulse.lgtm.build/artifacts/idfw/artifact-manifest.json
- Builder Day runbook: `docs/builder-day-runbook.md`
