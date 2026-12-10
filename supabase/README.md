# Room Pulse data setup

Run `schema.sql` in the Supabase SQL editor, then add these values to a local `.env` file:

```dotenv
VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_KEY
VITE_ROOM_CODE=builder-day
```

Do not put a service-role key in a browser build. Without both public connection values, the app deliberately starts in local demo mode with four seeded pulses. Demo mode synchronizes same-origin tabs with `BroadcastChannel` and persists to `localStorage`; it is a rehearsal fallback, not a shared internet backend.

Bootstrap the event room once with an 8+ character private host code:

```sql
select public.create_room(
  'builder-day',
  'replace-with-a-private-host-code',
  'Where are you right now?'
);
```

Open `?room=builder-day&view=host` and enter that code. For a one-time handoff, the code may be supplied in the URL fragment (`#host=...`); the app moves it to session storage and immediately removes the fragment from browser history. Never put the code in the query string, source, environment file, or deployment logs.

`rooms` and `pulses` are the only Realtime tables. The verifier is stored as a bcrypt hash in the separate `room_host_keys` table, which has no public policy/grant and is not published to Realtime. Host mutations use the bounded `room_host_action` security-definer RPC. Public pulse inserts are accepted only for an existing room whose response gate is open.

Public event participation still needs upstream request throttling and a retention job before an internet-wide launch. The schema constrains room, mood, and message values but does not claim to be a general-purpose anti-abuse service.
