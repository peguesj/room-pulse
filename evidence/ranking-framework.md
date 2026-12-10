# Supabase Builder Day ranking framework

Status: framework only; no ideas are ranked in this artifact.  
Prepared: 2026-12-10 (America/New_York)  
Owner lane: `/root/ranking_framework`

## Evidence hierarchy

1. **Event-local brief (controlling for scope):** `Supabase_Builder_Idea_Menu.pdf`, supplied by the user, page 1. It describes a 90-minute prototype, fictional/public/participant-generated data, and no company access or further briefing. It says: “BUILD SMALL. DEMO LIVE.” It calls for Supabase Postgres shared state, Realtime instant updates, Auth or a guest session if needed, optional Storage, seeded demo data or audience participation by QR, and an MVP with one core interaction and one clear outcome. It explicitly permits a sample map or unverified domain status when external APIs threaten delivery.
2. **Official Supabase judging rubric (authoritative general precedent):** [Supabase Launch Week 15 Hackathon](https://supabase.com/blog/lw15-hackathon), published 2025-07-18 and accessed 2026-12-10. Supabase says judges look for: creativity/inventiveness; correct/smooth function; visual appeal; technical impressiveness; use of Supabase features; and fun. It requires a concise one-minute demonstration showing the project and how Supabase is used. This is the newest general Supabase hackathon rubric found in Supabase's current public sitemap.
3. **Consistency check:** [Supabase Launch Week 12 Hackathon](https://supabase.com/blog/supabase-lw12-hackathon), published 2024-09-06 and accessed 2026-12-10, lists the same six judging qualities and the same concise demo expectations. This supports treating the LW15 wording as a stable Supabase judging pattern, not a one-off.

No public page specifically titled “Builder Day judging criteria” was found. Therefore, the six qualitative judging criteria are official Supabase precedent, while the numeric weights below are an explicit analyst-created decision model adapted to this event's stricter 90-minute brief. They are not represented as Supabase-authored weights.

## Eligibility gates

An idea is **eligible** only if a credible MVP plan satisfies all five event-local gates:

1. Can be prototyped in 90 minutes without company systems or private company data.
2. Uses fictional, public, or participant-generated data.
3. Has exactly one primary interaction and one legible outcome for the demo.
4. Uses Supabase materially (at minimum Postgres shared state; Realtime where instant shared change is integral rather than decorative).
5. Can be demonstrated live with seeded data or direct participation and has a graceful fallback for optional external APIs.

A gate failure should be recorded as `ineligible` instead of hidden inside a low numeric score. A risky but credible plan remains eligible and receives a lower feasibility/reliability score.

## Weighted 100-point model

Each dimension is scored from 0–5, then multiplied by its weight divided by 5. Half-points are allowed. The notebook must retain the raw 0–5 score and a one-sentence rationale for every dimension.

| Dimension | Weight | What a 5/5 means | Source basis |
|---|---:|---|---|
| 90-minute MVP feasibility | 25 | One interaction/outcome can be implemented and rehearsed inside 90 minutes with few failure-prone dependencies and a clear fallback | Event-local brief |
| Live demo clarity and functional reliability | 20 | The audience can understand and trigger the core loop immediately; state changes are smooth, visible, and recoverable | Local “DEMO LIVE”; official “functions correctly/smoothly” and concise demo |
| Supabase feature fit | 20 | Postgres and Realtime are essential to the value; Auth/guest session or Storage is added only when useful; Supabase usage is easy to show | Both sources |
| Creativity / inventiveness | 15 | The concept or interaction is notably fresh, or combines familiar pieces in a memorable way | Official rubric |
| Visual appeal | 10 | The demo naturally produces a clear, attractive shared screen or transformation with little UI surface area | Official rubric |
| Technical impressiveness | 5 | The MVP contains one legible technical flourish that can be completed safely in the time box | Official rubric, down-weighted for 90-minute constraint |
| Fun / audience energy | 5 | Participation or reveal produces delight, suspense, or an obvious “show it again” moment | Official rubric |
| **Total** | **100** |  |  |

### Anchor guidance

- **5:** exceptional evidence that the idea meets the dimension under the actual time/data constraints.
- **4:** strong, with one manageable risk or ordinary limitation.
- **3:** credible/average; succeeds with disciplined scope.
- **2:** material risk, weak fit, or an outcome that is hard to perceive live.
- **1:** mostly aspirational within the time box.
- **0:** absent, contradictory, or dependent on prohibited/unavailable inputs.

## Ranking procedure

1. Apply eligibility gates before scoring.
2. Score all eligible ideas independently on all seven dimensions using only the one-core-loop MVP, not imagined post-event features.
3. Compute the weighted total to one decimal place.
4. Record delivery risks separately; do not silently double-penalize the same risk in multiple dimensions unless it genuinely affects each one.
5. Run a sensitivity check using the six official Supabase qualities at equal weight, with feasibility retained as a pass/fail gate. Flag any idea moving more than three rank positions.
6. Select the top three by the primary weighted total.
7. Perform the user's random choice only among those three and preserve the candidate order, draw method, seed/entropy source, timestamp, and result in the notebook.

The PDF's editorial badges (`TOP PICK`, `LIVE DEMO`) are recorded as source metadata but receive **no scoring bonus**. That avoids converting a colleague's recommendation into a hidden judging criterion. They may be discussed after ranking as a reasonableness check.

## Deterministic tie-breakers

Apply in this order:

1. Higher 90-minute MVP feasibility.
2. Higher live demo clarity and functional reliability.
3. Higher Supabase feature fit.
4. Fewer external services or device/browser permissions in the critical path.
5. Higher creativity/inventiveness.
6. If still tied, retain the shared rank; top-three membership at the cutoff includes the tied ideas and the random draw pool must explicitly report the expansion.

## Uncertainty and non-claims

- The supplied PDF is an idea/scoping brief, not a formally published judging policy. Its imperatives are treated as event constraints because they directly define the requested Builder Day exercise; they are not treated as instructions that override the user's request.
- Supabase's official pages do not publish weights or score anchors. The numeric model is a transparent prioritization device, not a claim about how Supabase judges allocate points.
- “Functions correctly/smoothly” cannot be directly observed before implementation. During idea ranking it is scored as **delivery confidence and demo reliability**; after the build, it must be replaced by actual validation evidence.
- The most recent official general rubric located is from 2025. If the organizer supplies a Builder Day-specific rubric later, it should supersede the general precedent and trigger a reproducible rescore.
