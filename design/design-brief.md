# Room Pulse — design brief

Prepared: 2026-12-10 (America/New_York)  
Mode: UI Studio art direction  
Primary task: a person joins one room, submits one pulse, and immediately sees the room's collective state change.

## Design problem

Room Pulse needs to feel like a live room instrument, not a generic survey dashboard. The shared screen must communicate three things from across a venue: what to do, that the room is connected, and how the collective signal is changing. The phone view must reduce participation to one obvious tap without turning reaction choices into tiny icon-only controls.

## Direction: **The Room Is the Instrument**

Use an original signal-field composition: each pulse adds energy to a large central field, while a compact distribution rail provides exact counts. The field is emotional and memorable; the labeled rail is the stable, non-color-only reading. The visual metaphor comes from an oscilloscope or venue light meter, not from copying another polling product's chart.

### Composition

- **Shared display / wide:** a full-viewport stage with a narrow live-status header, a very large question at upper left, a dominant signal field occupying roughly two-thirds of the screen, and a lower response rail showing labeled proportions and counts. Join code/QR remains visible in a quiet right-side dock rather than competing with the result.
- **Participant / narrow:** room identity and connection status first, the current question second, then four large full-width or 2×2 labeled pulse pads. After submission, replace the prompt with a clear “you’re in the signal” acknowledgement while leaving the current room mix visible.
- **Hierarchy:** question → changing signal → labeled distribution → join instructions → operator details. Avoid a card grid around every piece of information.
- **Density:** one question, four pulse choices, one total response count. Defer history, moderation, profiles, and analytics.

### Typography

- Use the native system sans stack for zero-load reliability and robust glyph coverage. Distinction comes from scale and roles rather than a downloaded display font.
- Question: heavy, tight leading, responsive `clamp()` size; preserve a readable line length rather than centering a slogan.
- Live labels and room code: uppercase/monospace treatment with generous tracking, like event-control metadata.
- Counts: tabular numerals so live changes do not jitter.
- Keep reaction labels as text (`Electric`, `Curious`, `Unsure`, `Need a beat`) even if a symbol accompanies them.

### Color and material

- Base: near-black plum (`#120f18`) with a warm off-white (`#f7f2e8`), avoiding pure black/white glare on a large venue screen.
- Signal accents: acid chartreuse, electric cyan, hot coral, and lilac. Each reaction owns one accent, but every result also carries a visible label and numeric value.
- Surfaces: mostly open canvas with hairline rules and restrained translucent panels only where the QR/join dock needs separation.
- The central field may use layered CSS radial gradients and soft blur; no stock imagery or third-party visual assets are needed.

### Interaction and motion

- A pulse submission gives immediate pressed state, disables duplicate submission while pending, then announces success in a polite status region.
- New responses produce a short 300–450 ms energy ripple and smoothly update the distribution rail. Motion explains arrival; it does not run continuously.
- Preserve stable positions for labels and controls. Counts animate only if implementation time remains after reliable state updates.
- Respect `prefers-reduced-motion: reduce`: remove scale/pan/ripple behavior and use a brief opacity/color change plus immediate numeric update. No flashing, strobing, or full-screen zoom.
- Realtime status uses text plus shape: `LIVE` with a filled dot, `RECONNECTING` with an outlined dot, `DEMO DATA` with a square marker. Never rely on color alone.
- Keyboard focus uses a high-contrast double-ring treatment outside the pulse pad. Touch targets should be comfortably larger than 44×44 px.

### State family

- **Joining:** room code visible; submit controls withheld until room resolution.
- **Ready / empty:** prompt is actionable; field is calm; copy says “Be the first pulse.”
- **Submitting:** selected pad is visibly pending; all pads temporarily disabled; response text remains.
- **Success:** acknowledgement names the selected pulse and confirms inclusion.
- **Populated:** field and labeled distribution update without reordering controls.
- **Reconnect/error:** retain the selected response locally, explain the interruption, and expose a safe retry.
- **Seeded fallback:** clearly mark `DEMO DATA`; the shared display must remain useful without pretending seeded events are live participants.

## Reference findings carried into the design

1. Slido's current documentation separates participant, host, and present views; live results update across those views, and the presentation surface retains join instructions. Transfer: Room Pulse should have purpose-built participant and display compositions rather than one responsive dashboard trying to serve both jobs.
2. Slido exposes active participation cues (including typing/response activity) to help a presenter know whether the room is still engaging. Transfer: show a modest live response count/status, not an operator-heavy control console.
3. Mentimeter supports link, QR, and join-code entry, and its presentation view keeps response totals and participation instructions visible. Transfer: keep redundant join routes visible but visually secondary.
4. Mentimeter offers multiple result layouts and can hide/reveal results to limit bias. For this deliberately narrow MVP, do not add a layout switcher; preserve one stable visualization. A reveal mode is a future extension, not critical path.
5. MDN documents `prefers-reduced-motion` as the mechanism for replacing or reducing non-essential motion, especially large scale/pan effects. Transfer: treat arrival motion as progressive enhancement and preserve the same information without it.

## Reuse and rights

- Reuse platform primitives: semantic buttons/forms, CSS layout, gradients, media queries, system fonts, and native focus behavior.
- Slido and Mentimeter are interaction references only. Do not copy their layouts, screenshots, illustrations, brand colors, icons, text, or assets.
- MDN material informs standards usage; no MDN example code needs to be copied.
- QR generation may use an existing project dependency if already present; otherwise expose the join code/link first rather than adding a dependency during the core build.

## Tradeoffs and limits

- A signal field is more distinctive than a standard bar chart but cannot be the only quantitative view; the labeled distribution rail is mandatory.
- A dark venue display can feel dramatic but needs careful text and focus contrast on mobile; the same palette should be checked in actual browsers.
- Separate display and participant routes add a small amount of routing/state logic but prevent a compromised one-size-fits-all composition.
- No live interface existed at research time, so this is a design direction based on the verified product brief and fetched primary documentation. Rendered quality, keyboard order, contrast, QR scanning distance, and motion remain implementation-review items.
