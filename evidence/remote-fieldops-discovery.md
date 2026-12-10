# Room Pulse remote Supabase and FULLSEND field-operations discovery

Observed: 2026-12-10, America/New_York. Scope was read-only. No service, database, vhost, DNS record, deployment directory, credential, or FULLSEND run was changed.

## Decision

**Canonical backend target: `3vs-plesk` (DigitalOcean), not `3vs-plesk-azure`.**

The DigitalOcean host `vm-3vs-plesk-do` owns a complete, healthy, self-hosted Supabase stack at `/opt/vantage-workspace-supabase`, published through Plesk/nginx at `https://supabase-staging.vantage.3vs.io`. The Azure host `3vs.io` has ordinary application Postgres containers but no observed Supabase gateway, Auth, Realtime, Storage, PostgREST, or project root. Azure is therefore not an equivalent Room Pulse backend target.

The existing FULLSEND field-operations and shooting-range installation is also on `3vs-plesk`, under `/var/www/vhosts/fullsend.lgtm.build`, with the private range store at `private-fullsend/range.sqlite`. This places backend and field operations on the same reviewed host without making either one ownership evidence for Room Pulse.

## Evidence axes

### Process presence

On `3vs-plesk`, Docker reports these Supabase services running since 2026-11-25, each with a healthy container state:

- `vws-supabase-gateway` — Envoy API gateway, loopback `127.0.0.1:54331 -> 8000`
- `vws-supabase-db` — Supabase Postgres 17.6
- `vws-supabase-auth` — GoTrue
- `vws-supabase-rest` — PostgREST
- `realtime-dev.vws-supabase-realtime` — Supabase Realtime
- `vws-supabase-storage` — Storage API
- `vws-supabase-studio` and `vws-supabase-meta` — present but not exposed by the public API vhost

Container health is process/runtime evidence only; it does not establish Room Pulse schema adoption or application success.

On `3vs-plesk-azure`, no corresponding Supabase service family or gateway was observed. Several unrelated Postgres 16 containers exist for Forkmost and Docmost.

### Endpoint health

- `supabase-staging.vantage.3vs.io` resolves to the DigitalOcean host `68.183.24.135`.
- The public vhost proxies only `auth/v1`, `rest/v1`, `storage/v1`, `realtime/v1`, and `graphql/v1` to loopback `:54331`; all other paths return 404.
- Auth health returned HTTP 200 when exercised with the existing anonymous-key reference.
- PostgREST returned an authenticated response rather than a gateway/transport error; its root remains policy/schema constrained.
- A real HTTP/1.1 WebSocket upgrade to `/realtime/v1/websocket` returned HTTP 101 and remained open until the bounded probe timeout. This confirms the nginx → Envoy → Realtime upgrade path, not Room Pulse change delivery.
- Studio, pg-meta, internal metrics, and database ports remain private.

### Credential/reference availability

No credential values were copied or printed. The existing deployment keeps root-only configuration at `/opt/vantage-workspace-supabase/.env` and injects the public anonymous credential into `vws-supabase-gateway` as `ANON_KEY`. `SUPABASE_PUBLISHABLE_KEY` is declared but was empty in the sampled configuration, so the currently usable browser credential is the legacy public anonymous key. Secret/service-role keys remain out of the Room Pulse client.

Recommended build-time references on the owning deploy host:

- `VITE_SUPABASE_URL` ← fixed public URL `https://supabase-staging.vantage.3vs.io`
- `VITE_SUPABASE_ANON_KEY` ← `vws-supabase-gateway` container environment `ANON_KEY`, retrieved only during the controlled build

The built JavaScript necessarily contains the public browser key. That is acceptable only with RLS and bounded policies; the service-role key must never enter the build, logs, argv, repository, evidence, or browser.

### Database state and ownership

- Database `postgres` is primary (`pg_is_in_recovery() = false`).
- The sampled database does **not** yet contain `public.pulses`.
- The administrative role has create authority, but this observation is not authorization to bypass migration review.
- `/opt/vantage-workspace-supabase/apply-schema.sh` is a guarded **fresh bootstrap only** for exactly 102 pinned Vantage migrations. It must not be used to append Room Pulse to this already-adopted database.

Room Pulse needs a separate, transaction-bound incremental migration path: copy the reviewed Room Pulse migration as a new immutable file outside the pinned 102-file bootstrap set, validate its digest, apply it once through `docker exec vws-supabase-db psql -X -v ON_ERROR_STOP=1 -U supabase_admin -d postgres` inside explicit `BEGIN/COMMIT`, record a dedicated receipt, and verify table/RLS/publication behavior independently. Do not edit Vantage's pinned bootstrap manifest or migration history to disguise this application-specific addition.

### FULLSEND field operations

- `fullsend.lgtm.build` is an active Plesk subscription on DigitalOcean and currently returns HTTP 401 at its main surface.
- `ex.fullsend.lgtm.build` is public and returns HTTP 200.
- FULLSEND private state lives under `/var/www/vhosts/fullsend.lgtm.build/private-fullsend` with mode-restricted SQLite stores and session files.
- `range.sqlite` has explicit `range_runs`, `range_actions`, `range_checkpoints`, and `range_meta` tables. Run identity, action nonce/request digest, checkpoints, reports, and receipts are durable data concepts.
- Current FULLSEND application/runtime state must not be inferred from those files alone. The existing Phoenix process and vhost are separate from this read-only inventory.
- No existing Room Pulse project, run, vhost, or deployment root was found.

## Deployment binding proposal

### Backend

Use the existing DigitalOcean Supabase endpoint with a new Room Pulse-only table and policies. Keep Room Pulse's migration, receipt, and schema verification in its own deployment evidence rather than altering Vantage's immutable bootstrap count.

### Web application

Preferred canonical URL: `https://room-pulse.fullsend.lgtm.build` on `3vs-plesk`, with a new Plesk subdomain and static document root owned by the existing `fullsendroom` subscription. The name currently has no A record and no Plesk subdomain, so domain/vhost creation remains an explicit deployment action, not an observed target.

Fallback URL if DNS/subdomain creation is intentionally deferred: a reviewed `/room-pulse/` static route on `ex.fullsend.lgtm.build`. This is operationally faster but couples Room Pulse to the existing example application and is not the preferred long-term boundary.

The static deployment should use immutable release directories plus an atomic `current` link, preserve the previous release for rollback, serve `index.html` with no-store and hashed assets with immutable caching, and set a narrow CSP/connect-src that permits only same-origin assets and `https://supabase-staging.vantage.3vs.io` / `wss://supabase-staging.vantage.3vs.io`.

### FULLSEND shooting-range registration

Register one exact Room Pulse target/run through the existing FULLSEND application contract rather than directly writing `range.sqlite`. Required target facts:

- project: `builder-day-full-send`
- target: the immutable deployed release digest and canonical URL
- backend: DigitalOcean Supabase endpoint plus Room Pulse migration receipt digest
- source pin: local Git commit used for the build
- gates: source/build, schema/RLS/publication, deployment/rollback, participant→Realtime→display journey, responsive/accessibility, Atlas/offline, endpoint/CSP, and final receipt

User authorization covers routine Room Pulse gate approvals for this mission, but does not authorize changing unrelated Garden/FULLSEND runs or bypassing the range application's owner/nonce/request-digest contract. Automatic approvals should therefore be recorded through its normal action API with stable identities, not direct SQLite mutation.

### Current shooting-range admission gap

The installed release is `/var/www/vhosts/fullsend.lgtm.build/fullsend-releases/14e04bdfe8d28ac4b1924821` (resolved through `fullsend-code`). Its immutable public target catalog currently contains only `lantern-counter` and `pocket-refrain`. The range loader rejects unknown targets, validates a digest over each fixed target, and permits at most 30 catalog entries. **Room Pulse cannot be honestly started or imported as a shooting-range run until a new `room-pulse` target is added to the owning FULLSEND source, its catalog digest is recomputed by the implementation, the application is built/released, and the installed catalog is verified.**

The installed range has a `builder-day` 90-minute timing profile, so no new timing-profile invention is needed. A Room Pulse target should define checks for:

1. participant joins exact room and submits one bounded pulse;
2. RLS accepts the bounded anonymous insert and rejects invalid mood/message/room values;
3. Realtime delivers the insert to a separately loaded display;
4. room query identity survives participant/display/host navigation;
5. host can change prompt/reveal state only through the reviewed authority path;
6. seeded demo is visibly distinct from live Supabase data;
7. narrow/wide, keyboard, reduced-motion, Atlas, deployment and rollback evidence are bound to the same source/release digest.

The supported range CLI in `shooting-range-data.php` offers `prepare`, `checkpoint`, `attach`, `import`, `reference`, and receipt/binding operations against the private directory. It requires fixed target identity, canonical JSON digests, exact stage/check identities, and operator custody. No generic "approve all gates" endpoint exists. Automation must generate valid evidence for each check and then use the normal immutable receipt path; it cannot mark failures passed or substitute direct SQLite updates.

## Non-claims and blockers

- Supabase infrastructure is available and healthy on DigitalOcean; Room Pulse is not yet connected or migrated there in this read-only lane.
- No Room Pulse DNS/vhost exists yet.
- A listening service, HTTP 101, or healthy container is not evidence that Room Pulse events advance.
- No secret value was exported to the local project.
- No Azure Supabase target was found.
- Exact FULLSEND action/API invocation must come from the owning application source or owner contract before registration; database schema inspection alone does not grant a supported write interface.
