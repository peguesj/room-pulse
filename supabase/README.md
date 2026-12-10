# Room Pulse data setup

Run `schema.sql` in the Supabase SQL editor, then add these values to a local `.env` file:

```dotenv
VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_KEY
VITE_ROOM_CODE=builder-day
```

Do not put a service-role key in a browser build. Without both public connection values, the app deliberately starts in local demo mode with four seeded pulses. Demo mode synchronizes same-origin tabs with `BroadcastChannel` and persists to `localStorage`; it is a rehearsal fallback, not a shared internet backend.

The table policies allow public prototype reads and inserts, with constrained room, mood, and message values. They intentionally do not provide production abuse controls or retention. Add authentication, rate limiting, and a cleanup policy before broader deployment.
