# Prompt 013: My Lab

Implemented December 12, 2026. The supplied My Lab component and scoped CSS are integrated into the existing application at `/my-lab`. No additional application or dependency was installed.

The page includes the photographic kitchen, authenticated profile header, authentic product composition, four statistics panels, recipe library, flavor bars, favorites, activity, and the Restaurant-only production strip with CSS marble pedestal, emerald lighting, gold borders and orange export action. Existing navigation remains unchanged, with five main destinations and no AI Recipes item.

## Data and authorization

- `/api/recipes` lists or creates the current verified user's private recipes. `/api/recipes/:id` reads, edits metadata/favorite, or deletes; `/:id/duplicate` copies; `/:id/batch` scales for Restaurant accounts. Every lookup includes the session owner. Invalid UUIDs, unrecognized fields, forged provenance/evidence, unknown ingredients, duplicate ingredients, excessive quantities, invalid precision, and unauthorized Restaurant scope are rejected.
- Existing authentication middleware checks revocable sessions, verified email, exact mutation origins, JSON and session CSRF. Recipe mutations have their own bounded rate limiter. Private responses use `Cache-Control: no-store`; no raw document or owner/session data is returned. Lists and creation are bounded to 500 recipes per user.
- The existing Recipe model is extended with collection scope, favorite, and an explicit local-supporting-ingredient flag. Existing defaults remain compatible. Saving a current Lab snapshot preserves exact stable ingredient identities and centigram quantities. The current fixed supporting-ingredient catalog can be saved as provisional local ingredients; this does not activate or verify database Ingredient records. Existing experimental reference and exact-composition checks remain in place.
- New Lab captures are `user-created` / `untested` compositions. The existing assistant does not provide durable, server-attested proposal lineage to this feature, so captures do not acquire an AI badge merely because their name or quantities resemble AI output. Existing trusted origin/testing metadata is displayed and retained on duplication. Clients cannot assign those flags. No new experiment verification workflow is introduced.
- No predictions, model-generated scores, purchase prices, cost savings or personal profile details are accepted with a save. Flavor bars and comparison are recalculated through the existing deterministic engines. Cost comparisons remain explicitly unavailable without prices. Existing purchase prices remain visit-local.
- Recent activity is derived from current authorized recipe records and their last-update timestamps, not an invented or complete event ledger. Saved/favorite counts are real. Experiment and verified-savings statistics remain unavailable with explanatory text.

## Workflows

The existing Lab Save action now opens a named recipe form with optional description and collection scope. Guests receive a sign-in action; the draft is retained. Private My Lab supports search, All/Personal/Restaurant/AI/Lab Tested/Favorites filters, name/latest sorting, grid/list views, favorite, metadata editing, duplication and confirmed deletion. The comparison dialog compares two saved recipes' actual gram quantities and deterministic estimated flavor scores; missing prices/allergen information remain explicit.

Opening a recipe fetches it through its private endpoint and presents confirmation before touching the current draft. It uses the existing validated recipe application and PourController queue, retains bowl limits and creates the existing undo checkpoint. Cancellation before confirmation leaves the draft intact. No changes were made to pouring/mixing controllers, bowl geometry, the assistant drawer or calculation formulas.

Restaurant management offers saved-recipe selection, metadata/duplicate/delete actions and 1/5/10 kg or custom batch planning. The unchanged largest-remainder scaling function conserves exact batch totals at centigram precision. Export is checked again by the server for ownership and Restaurant account type. The downloadable UTF-8 text batch sheet contains the real recipe, timestamp, target weight, scaled ingredient quantities, available preparation instructions and limitations. Purchase costs are unknown because recipes do not persist prices. Commercial quantities are never applied to the bowl.

## Assets and visual review

All supplied assets were inspected. The kit assets are copied into `client/public/assets/my-lab/`; existing artwork is not overwritten. The supplied hero montage visibly contains conflicting package weights, so the page uses authentic individual 380 g cutouts instead. The restaurant display reference crop has a UI divider at its edge and is not used. The Pizza Palace avatar and illustrative reference recipe crops are not assigned to actual users or recipes. Real recipes use the supplied generic illustrative sauce photograph, labeled accordingly in its accessible description. The navbar retains the application's existing approved logo.

Captured and visually reviewed against `my-lab-kit/reference/approved.png`:

- [1440 desktop](../test-results/my-lab-013/populated-1440.png)
- [1920 desktop](../test-results/my-lab-013/populated-1920.png)
- [1366 desktop](../test-results/my-lab-013/populated-1366.png)
- [390 mobile](../test-results/my-lab-013/populated-390.png)
- [Arabic mobile RTL](../test-results/my-lab-013/arabic-mobile.png)
- [Empty personal collection](../test-results/my-lab-013/empty.png)
- [Guest mobile](../test-results/my-lab-013/guest-mobile.png)

The browser renders the real Vite application, with all API calls forwarded to an isolated Express/MongoDB test service. Populated screenshots contain synthetic isolated-test records only; none were inserted into Atlas. The desktop composition uses three columns, approximately 78/22 library/activity proportions, a 160 px hero, roughly 80 px statistic cards, compact recipe cards and a roughly 160 px Restaurant strip. Mobile stacks panels with no horizontal overflow. EN/AR/TR language persistence and Arabic direction were checked.

Remaining differences from the screenshot are intentional: actual profile/recipe content and counts, no invented avatar/location/team/trends/savings, the generic illustrative sauce photograph, authentic bottle labels rather than the decorative montage, a CSS pedestal, the existing application navbar/footer, six heuristic flavor dimensions and a compact edit/delete overflow. Long user content and localization can increase card heights. Pixel-identical parity is not claimed.

## Verification and actual attempts

Final root typecheck, zero-warning lint and production builds passed. All 9 My Lab cases passed in the final isolated run (35.1 seconds), all 7 existing database cases passed, and both selected Chromium regressions passed. The final direct/proxied health responses were exactly `{ "status": "ok", "service": "SauceLab API" }`; readiness reported connected, the catalog returned ten products, and guest access to `/api/recipes` returned 401. Both original development services remain running on 5173/5000. EN/AR/TR new key sets are aligned.

Commands run from the root unless indicated:

- `npm run typecheck`
- `npm run lint` (zero-warning rule)
- `npm run build`
- From `server/`: `node --import tsx --test tests/recipes.test.ts` — 9 focused tests, including three browser workflows, private persistence/re-login, two-owner isolation on every endpoint, validation/CSRF/origin checks, favorite, duplicate, compare, metadata editing, delete confirmation, opening/saving through the real Lab, unavailable-backend retry, guest-draft retention and batch export.
- From `server/`: `node --import tsx --test tests/database.test.ts` — 7 existing database/reference/evidence tests passed. Migration tests operate only on their fresh loopback test database.
- `npx playwright test tests/cost-polish.spec.ts tests/pouring-repeat.spec.ts --grep 'synthetic serving|five consecutive real-time pours at 1440'` — both selected regressions passed, including continuous exactly 110 g pouring.

Earlier attempts are not clean runs: initial test setup had an escaped-regex error, an unsupported test provider setting and a seed-record shape mismatch; these were corrected. Initial typechecking caught a sensory-result field mismatch. PowerShell's text pipe damaged newly written non-ASCII strings; Arabic/Turkish resources were replaced through a UTF-8 patch and visually checked. The expanded browser test exposed an implicit textarea-label problem; the form now uses explicit labels and the full focused suite passed afterward. Moving page logic into the feature folder briefly left three import paths unresolved; corrected before the final checks. Visual review also corrected crowded flavor rows and an English fallback word in the Arabic title.

A redundant root development start found the existing Vite/API processes and failed their port/lock checks. Only that redundant command was stopped; the original development services were retained. Final runtime probes check direct/proxied exact health, readiness, catalog and guest private access. No live account fixtures, Atlas writes, real email, Gemini requests, paid services, environment changes, deployment or Prompt 014 work were performed. The unrelated full browser suite was not run.

## Changed source files

- `client/src/App.tsx`, `client/src/pages/MyLabPage.tsx`, and the Save/loader integration points in `client/src/pages/InteractiveLabPage.tsx`.
- `client/src/features/my-lab/`: adapted `MyLabVisual.tsx`, `my-lab.css`, `MyLabWorkspace.tsx`, `RecipeDialog.tsx`, `RecipeForm.tsx`, `SaveRecipeButton.tsx`, `SavedRecipeLoader.tsx`.
- `client/src/services/recipes.ts` and aligned new `myLab` locale keys in EN/AR/TR.
- `shared/src/savedRecipes.ts` and its export in `shared/src/index.ts`.
- `server/src/models/Recipe.ts`, `server/src/validators/records.ts`, `server/src/controllers/recipes.ts`, `server/src/routes/recipes.ts`, and route registration in `server/src/routes/index.ts`.
- `server/tests/recipes.test.ts`, this document, `docs/PROJECT_CONTEXT.md`, and `AGENTS.md`.
- Dedicated copied kit assets under `client/public/assets/my-lab/` and generated screenshots under `test-results/my-lab-013/`.
