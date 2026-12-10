# Room Pulse production deployment receipt

- Observed: 2026-12-10 16:14 America/New_York
- Public app: https://pulse.lgtm.build/
- Runtime owner: Plesk on `3vs-do` (`68.183.24.135`)
- Source commit: `ad7c28b449afab969333e3c2600194a546a01a15`
- Built artifact digest: `1b935fee167d15fc421426b4c87b945eaf82792f1fa724a82e66a80d433a984e`
- Immutable release: `/var/www/vhosts/fullsend.lgtm.build/pulse-releases/ad7c28b449af-d58pending`
- Supabase endpoint: `https://supabase-staging.vantage.3vs.io`
- Qualifying features: Database and Realtime; RLS and protected host RPCs are also active.
- Realtime DELETE migration: `3bd211a81740d9f489889c0b7bdca9f08730b5bb5dd283cb8e948b101d1608f6`
- Production browser acceptance: `evidence/production/acceptance.json` — passed.
- Published companion artifacts: Visual Atlas, IDFW manifest, and field-operations notebook — HTTP 200.
- TLS, HTTP-to-HTTPS routing, CSP, frame denial, MIME sniffing denial, and no-store HTML caching were observed on the public origin.
- No private host code, service-role key, or DNS credential is recorded in this receipt or the client bundle.

The acceptance journey performs a real participant insert, observes the Supabase Realtime update on a separate shared-display page, and then exercises protected host RPC actions across all three pages.
