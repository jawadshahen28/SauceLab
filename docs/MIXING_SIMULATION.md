# Stirring and illustrative blending — Prompt 008

Implemented December 8, 2026. Public `/lab` now supports automatic and optional manual stirring, gradual visual blending, adding to a blended base, remixing, presentation history and completed-state restoration. This extends the current steel bowl, original bottles and precise local mixture architecture. No AI/provider, scientific analysis, permanent recipe, database write, dependency or paid service is introduced.

## State and transactions

The version-1 `MixtureDraft` remains the source of truth. Optional `blend: { version: 1, entries }` records the last completed composition using only stable source/ID references and exact grams. Colors, names, percentages, controllers and transient progress are not stored. A composition snapshot is necessary to distinguish a real blended base from subsequent additions; no ingredient history is inferred.

`mixingStatus` derives empty, unmixed, mixed or needs-remixing from entries and the base. Active `mixing` is transient hook state. At least two distinct entries are required. The canonical composition fingerprint sorts stable identities and integer hundredths of a gram; it is an equality key, not a security hash.

Acceptance captures an immutable composition, draft ID, previous base and unique operation ID. Unlike pouring, mixing commits **at completion**, through one existing reducer command. The reducer independently checks draft ID and fingerprint before `mixMixture` creates one history snapshot; entries, total grams and composition percentages remain unchanged. Duplicate acceptance/completion and stale operation IDs are guarded synchronously. No frame or pointer movement commits history or quantities.

Additions retain a valid base and render only the difference as new deposits. Repeated additions to an existing ingredient use the actual difference in grams. Edits/removals clear the base when reconstruction would be uncertain; catalog pruning clears affected blend metadata in present and history. Reset clears everything in the draft and is undoable. Undo/redo restore both exact entries and presentation metadata, including undoing only a mix, or undoing an addition back to a completed blend.

## Playback and interruption

`MixingController` owns guarded operations; `useMixing` owns one independent browser `requestAnimationFrame` resource, fresh timestamps and captured presentation. It does not subscribe to Motion's shared update queue. The Prompt 007.1 paint-starvation fix remains intact. Pouring exposes a synchronous active check; both acceptance paths reject concurrent operations as well as disabling conflicting controls.

Automatic operation duration is 4 seconds, starting at its first browser frame: entering → stirring → settling → exiting → completed. An elliptical path makes approximately 3.2 controlled turns with a gradual slowdown. Entry/exit opacity, position and mild handle rocking are coordinated with the same timeline. Duration and speed are artistic interaction parameters, not culinary mixing measurements.

Finish Mixing cancels playback and commits the captured result once. Cancel Mixing cancels without committing. Switching manual to automatic keeps the operation ID and current blend progress. Reduced motion uses 120 ms feedback with no moving spoon, swirl or particles. Unmount uses synchronous layout-effect cleanup to cancel before another browser frame; external composition/draft replacement invalidates the capture. Stale render state is discarded so undo cannot revive an interrupted lock.

**Recovery policy:** refresh/navigation during an unfinished mix restore the last valid committed appearance, with the accepted ingredients intact. No half-completed animation is stored or resumed. A mix that already committed before navigation remains completed. Pouring still commits its quantity exactly once at acceptance and remains recoverable independently.

## Manual stirring and touch

Select Manual Mixing, then Mix Sauce. A short entry positions the spoon; it waits without a continuously running idle loop. Drag the handle or the generous bowl interaction area in either direction. Coordinates are converted with the SVG screen matrix, independent of viewport scaling and RTL. The spoon head stays in a constrained ellipse inside the well. Approximately 2.25 meaningful revolutions complete the blend, followed by a short exit.

The accumulator rejects a central dead zone, tiny jitter and large discontinuous jumps. Stationary pointers do not advance blending. Browser-coalesced pointer samples are processed with a bounded 64-sample cap; presentation is published at most once per browser frame. Pointer capture is single-pointer, released on up/cancel/lost capture; a new gesture continues the same operation. Automatic Mixing, Finish Mixing and Cancel Mixing remain accessible throughout manual mode. Keyboard users always have an automatic path.

Chromium touch review found that SVG-child-only `touch-action: none` still allowed gesture cancellation. The active manual **SVG viewport** now also scopes that property; it is removed on completion/cancel/fallback. The page and other controls retain normal scrolling. Real CDP touch gestures verified no scrolling inside the active area, cancellation/resume, completion, and scrolling outside it.

## Spoon and bowl layers

`MixingSpoon` is a small layered SVG: tapered highlighted steel handle, curved head, concave metallic gradient, contact shadow and restrained sauce edge. It uses the existing 640 × 430 coordinates. The spoon renders after the contents and before the unchanged bowl-front/rim, preserving foreground occlusion. The head is constrained inside the well during stirring; the idle utensil is absent. Product labels are never mirrored or replaced.

The existing three-area layout and quantity controls remain. Mixing controls sit directly below measurement; a height-aware laptop adjustment reserves room without changing bowl geometry. Starting mixing brings the workbench into view when needed. Manual touch blocking is local to the active vessel. EN/AR/TR cover every action, hint, status, progress label, recovery notice and visual explanation. Screen-reader status is independent of the busy visual subtree; progress has localized values, and reduced motion and focus indicators remain supported.

## Gradual rendering and estimated color

The original separate deposits remain before mixing. During blending they subtly deform, move toward the shared center and gradually fade. `BlendSurface` grows in opacity while clipped curved ingredient-colored bands swirl through an organic puddle. Streak opacity peaks mid-blend and fades before completion; the final surface retains an uneven contour, directional gloss and edge shading. A previous blended base crossfades into the updated result while actual new deposits remain distinguishable early in remixing. This is a progressive transition, not a final-frame color switch.

The fill scale remains `min(1, sqrt(grams / 1700))`. Surface radii use that same mapping and the existing dry/liquid artistic coefficients. Mixing never changes grams or makes a small recipe fill the bowl. The stage's fill-scale attribute is checked across real mixing frames; the completed surface matches the final animation frame. Shape redistribution/coalescence is artistic, not a volume conversion.

`estimateVisualColor` converts each known six-digit illustrative sRGB swatch to linear light, accumulates integer gram weights in canonical identity order, averages once and converts back to sRGB. Repeated identity fragments are combined before summation. Empty/all-unknown input returns `color: null`; partial data reports unknown identities and weight coverage rather than fabricating source colors. The renderer's neutral unknown-color fallback is only a visual placeholder. All current catalog/proposed inputs have existing editorial swatches.

Flow presets influence restrained surface gloss and spice distribution. Dry-only mixtures render a matte dry patch and an explicit localized dry-blend description, with no liquid gloss. At most 24 small spice flecks are distributed over the blended surface; marbling uses at most ten bands. Thick/medium/light/dry are artistic parameters, never measured viscosity/density or numerical scientific scores.

**Limitations:** this is lightweight 2D culinary illustration. Real pigment behavior, opacity, concentration, chemistry and lighting are not modeled by linear RGB. Neither color nor apparent texture is scientifically validated. There is no fluid solver, flavor/cost/pH/nutrition/allergen calculation, Gemini integration or permanent recipe saving. Browser-local storage is not cloud synchronization.

## Persistence and migration

Existing `saucelab.lab.v1.*` keys, account isolation and intentional guest-to-verified-account transfer stay in the existing provider. Old drafts without blend metadata restore as unmixed. Metadata is strictly validated for version, bounded unique entries, precise grams and containment within the current composition. Invalid/unsupported blend metadata is ignored while valid ingredients/history are restored with a localized notice; original stored bytes remain untouched until a real change, including after dismissing that notice. Unknown root draft versions remain unsupported as before.

History remains bounded to 30 steps in memory. Serialization additionally discards the oldest/farthest undo/redo snapshots as necessary to stay below the existing 256,000-character restore bound; current entries and completed base are always retained and in-memory history is not mutated. This avoids producing a large mixed draft that cannot restore itself. No auth token, password, email, profile or OTP data is added to storage.

## Integration points

Future Prompt 009 can consume validated `draft.entries`, stable identities, derived total and proportions through the existing shared functions. Presentation metadata and color estimates confer no experimental evidence or sensory accuracy. Pouring, stirring and a future analysis provider stay separate; provider availability must never determine core mixing functionality.

## Files

- Shared: `shared/src/mixture.ts` (optional validated base, pure state/history integration and bounded restoration).
- New feature files: `client/src/features/lab/mixing.ts`, `useMixing.ts`, `MixingSpoon.tsx`, `BlendSurface.tsx`, `ManualStirArea.tsx`, `MixingControls.tsx`.
- Integrated feature files: `SteelBowl.tsx`, `MixtureProvider.tsx`, `mixtureContext.ts`, `storage.ts`, `usePouring.ts` (synchronous active query only).
- Workspace: `client/src/pages/InteractiveLabPage.tsx`, `client/src/styles/mixing.css`, `client/src/main.tsx`, EN/AR/TR `translation.json` resources.
- Tests: `tests/unit/mixing.test.ts`, `tests/mixing.spec.ts`, and one additional isolated account-migration case in `tests/auth.spec.ts`. Prior pouring tests are preserved.
- Documentation: `AGENTS.md`, `README.md`, `PROJECT_CONTEXT.md`, `ROADMAP.md`, `INTERACTIVE_LAB.md`, `POURING_ANIMATION.md`, and this file.

## Verification

Final executed checks, December 8, 2026:

| Check | Actual result |
|---|---|
| `npm run test:unit` | 29 passed (13 new mixing/state/color/storage/input cases plus 16 retained cases) |
| `npm run test:api` | 27 passed, fresh loopback MongoDB and mocked email only |
| `npm run typecheck` | Passed, including shared/client/server and browser-test/config types |
| `npm run lint` | Passed with zero warnings |
| `npm run build` | Shared/client/server production builds passed |
| `npx playwright test --output=test-results/prompt008-final` | 63 passed, 1 failed in 12.1 minutes; found the history-control overlap below |
| Isolated unchanged navigation/refresh regression after the UI fix | Passed (15.5 seconds including runner startup) |
| Final headed pouring suite plus continuous live flow | **12/12 passed in 4.3 minutes**, including all 11 prior pouring regressions |

The full browser run passed all nine new mixing cases and the new isolated account migration case. It also passed the remaining catalog, authentication/OTP, draft isolation/history, localization, responsive and previous pouring cases. Its single failure was an existing paused-clock navigation test: an animated row intercepted the Undo button after reload. The UI now isolates the mixture panel and layers its history controls above animated rows, with the inherited panel background. No test assertion was removed, no forced click was added, and the existing pouring test files were not changed. The isolated case and entire pouring suite passed after that fix. Thus all 64 distinct browser cases have passing coverage across the full and focused runs; this is not a claim that the initial 64-case command exited cleanly.

Final headed command: `npx playwright test tests/pouring.spec.ts tests/pouring-repeat.spec.ts tests/mixing.spec.ts --grep 'pouring|continuous live' --headed --workers=1 --output=test-results/prompt008-final-live`.

The continuous case uses the real development site, native clicks, live public Product API and real browser time with reduced motion disabled. After a real UI reset, all three sauce pours completed, and **25 + 50 + 20 = 95 g** remained **95 g after mixing**. Adding 5 g paprika retained the previous blended base and a distinct spice deposit, marked needs-remixing, and a second mix completed. Undo/redo preserved weights; refresh restored the completed appearance and exactly **100 g**, with four entries. Per-browser-frame observations verify translated/rotated bottles, visible streams/particles, spoon entry/stir/exit, intermediate marbling, deposit growth, unchanged fill scale/weight during mixing and released controls. No page exceptions or unexpected console errors occurred; the expected guest `/auth/me` 401 is excluded.

Mouse and real CDP touch gestures passed: stationary/jitter filtering, clockwise/counterclockwise movement, automatic fallback, cancellation/resume, completion, no active-area scrolling and normal outside scrolling. The EN/AR/TR matrices passed at 1920, 1440, 1366 × 768, 1280, 1024, 768, 390 and 360 pixels. Viewport bounds explicitly check the bowl at laptop/mobile sizes. These are Chromium viewport/touch-emulation checks, not physical handset or frame-rate benchmarks.

## Reviewed visual evidence and final service state

- `test-results/mixing-008-continuous.webm`: final uninterrupted **37.40-second** headed recording, approximately 3.79 MB; includes reset, pours, automatic mixing, a new ingredient, remixing, undo/redo and final refresh. A decoded final-run stirring frame was inspected. Encoded video rate is not an application FPS measurement.
- Separate deposits: `mix-008-unmixed.png`.
- Entry: `mix-008-en-entering.png`.
- Stirring/partial marbling: `mix-008-en-1440-partial.png`.
- Homogeneous finished surface: `mix-008-completed.png`.
- Actual new deposit over the retained base: `mix-008-new-deposit.png`.
- Remixing: `mix-008-remixing-video.png` (frame from an earlier successful headed run).
- Mobile manual input: `mix-008-manual-mobile.png`; desktop: `mix-008-manual-mouse.png`.
- Arabic RTL: `mix-008-ar-390-partial.png`.
- Final restored 100 g: `mix-008-100g-restored.png`.

All screenshots above are under `test-results` and were visually inspected. Localized entry/partial stills pause the actual controller at known times; continuous live video and its decoded frame independently show real-time behavior. No replacement product or bowl imagery was generated.

Final direct/proxied liveness matched the exact health contract; readiness reports MongoDB connected, Product API source is mongodb with all ten approved IDs and no duplicates, and the frontend returns 200. The complete `server/.env` fingerprint is unchanged; JWT, independent verification secret and Brevo key/sender remain configured, without revealing values or sending a real message. The existing development watchers were retained; no manual server stop/start, duplicate Vite instance, LAN/firewall/configuration change, live database write, paid service, Gemini or Prompt 009 work occurred. Both development services remain running at **http://localhost:5173/lab** and API port **5000**.
