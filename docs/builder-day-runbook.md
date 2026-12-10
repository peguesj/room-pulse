# Room Pulse · Builder Day runbook

Use this for the rehearsal and the competition. The live room is `builder-day` at <https://pulse.lgtm.build/>.

## Three surfaces, two QR codes

| Surface | Route | Who uses it | Credential rule |
| --- | --- | --- | --- |
| Guest | `https://pulse.lgtm.build/?room=builder-day` | Every listener | Public; no account or secret |
| Host | `https://pulse.lgtm.build/?room=builder-day&view=host` | Speaker/operator | QR opens authentication; enter the private code separately |
| Display | `https://pulse.lgtm.build/?room=builder-day&view=display` | Projector/shared screen | Public read-only presentation surface |

The **Guest QR** and **Host QR** must be visually labeled and distinct. Never put the host code in a QR code, URL, slide, screenshot, repository, notebook, evidence file, or chat message. A fragment-based host handoff is supported by the application but is not the public Builder Day setup path.

Assign every active person a card from the [participant guide](https://pulse.lgtm.build/builder-day/participants/) before the demo begins. The roles are Speaker/Host, Curiosity Guest, Tension Guest, Spark Guest, Decision Guest, and Display Observer.

## Before people enter

1. Open Display on the projector and confirm the badge says `SUPABASE REALTIME`.
2. Scan Host QR on the speaker device, enter the private host code from the owner-only credential location, and confirm controls unlock.
3. Load the first scripted beat; do not start with arbitrary historical responses.
4. Put Guest QR on the shared screen and verify it opens the participant view on a separate device.
5. Keep the Visual Atlas and evidence links closed unless a judge asks about implementation or verification.

## The 90-second story

### 1 · Curiosity / setup

Read:

> Before I explain anything, scan the code and tell the room where your attention is.

Ask listeners to tap the closest signal. Expected shape: mostly `Curious`, with a little `Spark` and `Stuck`.

### 2 · Tension / overload

Read:

> Now imagine the explanation gets dense. Tap the signal you would send me before you disengage.

Pause. Invite another pulse. Expected movement: `Stuck` rises. Say: “That is exactly the moment most rooms hide from the speaker.”

### 3 · Reveal / spark

Read:

> Here is the reveal: every tap is stored in Supabase Postgres and pushed to this screen with Realtime.

Invite another pulse. Expected movement: `Spark` rises. Point to the change and say: “That movement is Supabase Realtime, not a prerecorded animation.”

### 4 · Decision / useful action

Read:

> The room has spoken. Should we go deeper, move on, or pause?

Use the visible distribution to make one real choice. Then demonstrate hide/reveal and pause/reopen.

## Seed beats and human evidence

The host script can load deterministic seed distributions for all four beats. Seed data makes the story reproducible when the room is small and demonstrates state transitions; it is labeled rehearsal data and is never presented as human feedback.

For actual validation, use at least two real listeners and follow [`evidence/human-rehearsal-protocol.md`](../evidence/human-rehearsal-protocol.md). Record only aggregate observations. Automated browsers prove transport and interface behavior; they do not prove comprehension or facilitation.

## What qualifies the Supabase use

- A listener action inserts a constrained row into Supabase Postgres.
- Supabase Realtime sends that change to a separate Display client.
- Row Level Security permits public room reads and bounded pulse inserts while denying direct host-state mutation.
- A private verifier table and bcrypt-protected `SECURITY DEFINER` RPC guard host actions.
- Clear/reset uses full-row Realtime DELETE payloads so every connected client converges.

If an automated check flags the entry, open the Supabase dashboard and show the `rooms` and `pulses` activity plus the Realtime publication. Do not expose the private verifier table or any key.

## Recovery

- **Badge is not `SUPABASE REALTIME`:** keep the page open for automatic reconnection, then reload once. Do not switch to demo mode during judging.
- **Guest scan opens the wrong surface:** use the labeled Guest QR; it must not contain `view=host` or `view=display`.
- **Host scan asks for a code:** correct behavior. Retrieve the code privately and enter it on the speaker device.
- **Old responses distract from the story:** use Clear all pulses, then load the intended scripted beat.
- **Room is noisy:** pause responses, explain the current signal, then reopen.
- **Projector fails:** open Display on any browser; the room state lives in Supabase, not in the projector.

## Submission checklist

- Live public URL: <https://pulse.lgtm.build/>
- Public repository: <https://github.com/peguesj/room-pulse>
- Supabase project connected in the Builder Day submission UI.
- Database and Realtime behavior demonstrated in the pitch.
- Same-day source history preserved.
- Host and Guest QR routes checked on separate devices.
- Human rehearsal result recorded honestly, or still labeled pending.
