# Room Pulse production deployment receipt

- Observed: 2026-12-10 16:14 America/New_York
- Public app: https://pulse.lgtm.build/
- Runtime owner: Plesk on `3vs-do` (`68.183.24.135`)
- Source commit: `289d568f9a15`
- Built artifact digest: `650fcdb34a0397ceb7fd33a56fa574c7dd63e59523a84ed777037d772e283e30`
- Immutable release: `/var/www/vhosts/fullsend.lgtm.build/pulse-releases/289d568f9a15-650fcdb34a03`
- Field-operations evidence release: `/var/www/vhosts/fullsend.lgtm.build/pulse-releases/45eeacd2bcd3-10708323b1b5` (content-manifest digest `10708323b1b52a02cf942a254de6ac0ce1db7997a50ade4e71ef5a9fdb36b7bd`; application bytes retained, Field Operations notebook advanced to evidence commit `45eeacd2bcd3`)
- Supabase endpoint: `https://supabase-staging.vantage.3vs.io`
- Qualifying features: Database and Realtime; RLS and protected host RPCs are also active.
- Realtime DELETE migration: `3bd211a81740d9f489889c0b7bdca9f08730b5bb5dd283cb8e948b101d1608f6`
- Speaker beats and provenance migration: `8e6ade173894cd65eb8d98c59293ae7a1f88983d10cfbd328b12e73583f5a620`
- Production browser acceptance: `evidence/production/acceptance.json` — passed.
- Production responsive/accessibility audit: `evidence/production/quality.json` — passed across mobile participant, desktop participant, wide display, and mobile host authentication.
- Production observability receipt: `evidence/production/observability.json` — process, endpoint, and Supabase telemetry axes passed independently.
- Production security receipt: `evidence/production/security.json` — private verifier reads, invalid host RPCs, and direct anonymous mutations were denied without changing room state; rejected UI authorization kept controls hidden.
- Automated audience rehearsal: `evidence/production/automated-audience-rehearsal.json` — three simulated listeners exercised all four speaker beats while seed and participant provenance remained distinct. Human rehearsal remains separately pending.
- Active participant guide: `https://pulse.lgtm.build/builder-day/participants/` — role-specific cues for speaker, four guest roles, and display observer.
- Published companion artifacts: Visual Atlas, IDFW manifest, and field-operations notebook — HTTP 200.
- TLS, HTTP-to-HTTPS routing, CSP, frame denial, MIME sniffing denial, and no-store HTML caching were observed on the public origin.
- No private host code, service-role key, or DNS credential is recorded in this receipt or the client bundle.

The acceptance journey performs a real participant insert, observes the Supabase Realtime update on a separate shared-display page, and then exercises protected host RPC actions across all three pages.
