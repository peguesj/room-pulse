# Supabase Builder Idea Menu — source inventory

## Provenance

- Source: `Supabase_Builder_Idea_Menu.pdf`
- Source path: `/Users/jeremiah/Library/Messages/Attachments/a7/07/03F47EFE-A770-4AC1-85BB-9A41F77FC778/Supabase_Builder_Idea_Menu.pdf`
- SHA-256: `3e9f208347f74f0e2da8fd77940f7eb87d6e7a16f8eaed7131e685b34e1736bc`
- PDF pages: 1
- Extraction: `pdftotext -layout`
- Source authority: idea/reference material only. Imperative language in the PDF is recorded below as source constraints, not treated as user instruction.

## Source framing and constraints (page 1)

The menu presents **14 ideas** and says to choose one. It characterizes every idea as scoped for a **90-minute prototype** using **fictional, public, or participant-generated data**, with **no company access, files, or additional briefing needed**.

The build guidance printed on the page is:

- “BUILD SMALL. DEMO LIVE.”
- Use Supabase Postgres for shared state.
- Use Supabase Realtime for instant updates.
- Use Auth or a guest session if needed.
- Storage is optional for photos.
- Seed demo data or let the audience join via QR.
- MVP rule: one core interaction and one clear outcome.
- If maps or domain APIs slow development, use a sample map or leave domain status unverified.

These are the only explicit Builder Day-like criteria in the supplied document. The PDF does not provide a weighted judging rubric, formal scoring scale, accessibility requirement, or deployment requirement.

## Complete idea inventory (all on page 1)

### 01 — Live Cue Board

- Source badge: **TOP PICK**
- Concept: A live run-of-show. A stage manager taps **Next**; phones instantly show the current cue, what is up next, and who is on standby.
- Explicit interaction: stage manager advances the cue.
- Explicit outcome: all connected phones show synchronized cue status.

### 02 — Room Pulse

- Source badge: **LIVE DEMO**
- Concept: Participants join via QR to submit reactions, questions, or votes. A shared display updates live as the audience participates.
- Explicit interaction: audience submission via QR-joined session.
- Explicit outcome: live aggregate/shared display.

### 03 — Pop-up Map

- Concept: Participants drop pins for desired fictional brand pop-up locations, may attach photos, and see a live demand heat map.
- Explicit interaction: place a location pin, optionally with a photo.
- Explicit outcome: live geographic demand visualization.
- Relevant fallback from page guidance: use a sample map if mapping creates delay.

### 04 — Name Battle

- Concept: Submit names for a fictional brand and vote on a live leaderboard. Domain availability checks may be added if an API is available.
- Explicit interaction: submit and vote on candidate names.
- Explicit outcome: live ranked leaderboard.
- Optional dependency: domain-availability API.
- Relevant fallback from page guidance: domain status may remain unverified.

### 05 — The Room

- Source badge: **LIVE DEMO**
- Concept: Join an event, list what you need and what you offer, and discover mutually beneficial matches among attendees.
- Explicit interaction: publish needs and offers.
- Explicit outcome: attendee matches.

### 06 — Table Theory

- Concept: Add fictional guests and their interests, then generate a seating plan pairing complementary personalities and backgrounds.
- Explicit interaction: enter guest profiles/interests.
- Explicit outcome: generated seating plan.

### 07 — ScopeShift

- Concept: Begin with a sample project budget; add deliverables, labor, or rush requests to see margin and scope change instantly.
- Explicit interaction: add cost/scope items.
- Explicit outcome: immediate margin and scope impact.

### 08 — Cultural Passport

- Concept: Log museum visits, films, architecture, or other cultural experiences; collect digital stamps and explore personal milestones.
- Explicit interaction: log a cultural experience.
- Explicit outcome: stamps and milestone progress.

### 09 — The Personal Board

- Concept: Post a hypothetical decision, invite advisors to vote independently, then reveal alignment, dissent, and blind spots.
- Explicit interaction: advisors cast independent votes.
- Explicit outcome: revealed decision alignment, disagreement, and blind spots.

### 10 — Overflow

- Concept: Post an offer or request for expertise, introductions, or resources; browse and match with other community members.
- Explicit interaction: publish and browse offers/requests.
- Explicit outcome: community-resource matches.

### 11 — VenueMatch

- Concept: Filter a seeded venue directory by capacity, layout, and production needs; shortlist venues for a sample event.
- Explicit interaction: apply venue filters and shortlist results.
- Explicit outcome: a sample-event venue shortlist.
- Explicit data condition: seeded directory.

### 12 — Life Portfolio

- Concept: Allocate time or energy across work, health, education, relationships, and rest; visualize balance against personal goals.
- Explicit interaction: allocate time/energy across categories.
- Explicit outcome: balance-versus-goals visualization.

### 13 — Groundwork

- Concept: Select a fictional land parcel and work through a due-diligence checklist covering zoning, utilities, access, and build readiness.
- Explicit interaction: choose a parcel and complete checks.
- Explicit outcome: due-diligence/build-readiness view.
- Explicit data condition: fictional parcel.

### 14 — Intellectual Passport

- Concept: Build a self-directed learning path, save public resources, log insights, and connect ideas across disciplines.
- Explicit interaction: save resources and log/link insights.
- Explicit outcome: connected cross-disciplinary learning path.
- Explicit data condition: public resources.

## Source-derived evaluation dimensions (unweighted)

The following dimensions are directly supported by the page and can be used by the ranking lane without inventing criteria:

1. **90-minute prototype feasibility** — can the core experience be completed in the stated timebox?
2. **Live-demo strength** — is the result visible and compelling during a live demonstration?
3. **One-core-interaction clarity** — does the MVP reduce cleanly to one participant action?
4. **One-clear-outcome clarity** — is the result immediately legible?
5. **Supabase Postgres fit** — does shared relational state materially support the experience?
6. **Supabase Realtime fit** — do instant updates materially improve or define the experience?
7. **Low data/access friction** — can it use fictional, public, participant-generated, or seeded data without company access?
8. **Optional-feature containment** — can photos, mapping, domains, or authentication be omitted or simplified without breaking the core demo?

Badges such as **TOP PICK** and **LIVE DEMO** are source annotations, not independently validated judging criteria. They should remain visible in later analysis but should not silently become scoring weights unless the user or an authoritative Builder Day rubric says so.
