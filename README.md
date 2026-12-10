# Room Pulse

Room Pulse is the reproducibly selected FULLY SEND IT build from the Supabase Builder Day idea menu. Audience members join a room, send one reaction, and watch the shared signal shift in real time.

## Run

```bash
npm install
cp .env.example .env
npm run dev
```

Without Supabase environment values, the app runs in a local seeded demo mode. With a project URL and publishable key, apply `supabase/schema.sql`, enable Realtime for the table as described there, then restart the app.

Open `?view=display` for the shared display. The default route is the participant/control view.

## Evidence

- Ranking notebook: `output/jupyter-notebook/builder-day-idea-ranking.ipynb`
- PDF inventory: `evidence/idea-inventory.md`
- Ranking framework: `evidence/ranking-framework.md`
- Rig/Gate Watch: `evidence/topology-and-gate-watch.md`
