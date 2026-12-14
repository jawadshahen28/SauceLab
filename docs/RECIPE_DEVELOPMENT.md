# Prompt 012 — recipe development and restaurant costing

Implemented December 12, 2026. The existing Gemini model, private environment, approved Lab design and native animation controllers are retained. No live database mutation, permanent recipe saving, calibration, dependency installation, billing activation or Prompt 013 work occurred.

## Culinary workflow

The Optimize Recipe toolbar action opens the existing assistant with a compact constraint editor. Goals cover cost, creaminess, heat, sweetness, sourness, sodium, balance, food suitability and similar flavor at lower cost. Inputs include resulting target weight, serving weight, recipe/serving cost ceilings and currency, ingredients to preserve/exclude, maximum estimated sensory deviation, food and free-form preferences. New recipes default to 100 g in the provider instructions; explicit selected targets are supplied in structured context. Physically mixed improvements and new-batch reformulation are distinct operations.

The existing trusted context now includes compact per-field profiles/provenance for the ten approved products and twelve proposed supporting ingredients, plus bounded development/production inputs. Manufacturer transcription, heuristic predictions, estimates and missing/conflicting evidence remain separate. AI instructions cover doner, shawarma, kebabs, burgers, chicken, fries, sandwiches, wraps, salads and grilled meats as culinary suggestions. Manual catalog-based pairings remain available without Gemini and do not consume quota.

Quick actions use the existing Send workflow when processing consent is present; otherwise they populate the composer so the user can give consent first. Actions that require a mixture are disabled when empty. Free-form conversation remains available. Existing provider limits, disclosure, optional purchase sharing, cancellation and localized errors are retained.

Structured proposals can include intended pairing, ingredient reasoning and qualitative direction. Existing photographs provide thumbnails. Preview/Compare display the resulting recipe's actual weight, exact quantities to add, six deterministic sensory dimensions, nutrition, allergen warnings and cost. Before/after views add ingredient quantities and added/removed identities, estimated similarity, cost at equivalent weights/servings, and daily/monthly ingredient savings where calculable. Flavor bars use emerald/amber only in relation to the selected directional goal; unrelated changes remain neutral. Keep Current and Continue Chat do not modify quantities.

## Bounded calculation integration

This implementation uses the allowed **server-side proposal/evaluation workflow**, preserving the established structured-response transport rather than introducing a free-running function-call loop. A single normal provider generation produces at most three validated candidates and/or one strict production argument object. SauceLab performs the calculations. No arbitrary tool names, code, database actions or provider-supplied analysis are executed.

Available capabilities map to existing and new pure functions:

| Capability | Implementation |
| --- | --- |
| Available ingredients/current mixture | Existing authoritative catalog and whitelisted current context |
| Flavor/nutrition/allergen evidence | Unchanged `analyzeMixture` / `analyzeNutrition` engines |
| Exact ingredient cost | Existing `analyzeCost`, `userPriceRecord` and exact per-gram fractions |
| Compare recipes/constraints | New `evaluateCandidate` and `commercialComparison` |
| Production quantities/cost | New `scaleRecipe` and `restaurantCalculation` |

Candidate evaluation checks resulting weight, preserved/excluded identities, same-currency budgets, actual normalized savings, requested directional changes and available similarity evidence. Unknown prices/currencies never establish savings. Sodium reduction requires complete supplied-label sodium data, not illustrative estimates. Estimated similarity is `100 − 10 × mean absolute score difference` only when all six dimensions have complete coverage on both sides; otherwise it is unknown. Similar-cost optimization defaults to a maximum mean deviation of 1/10 when omitted, shown as 1 when selected in the editor. This is an uncalibrated comparison heuristic, not proof of identical taste.

Balance and food suitability remain qualitative culinary judgments, not measured taste-quality scores. This is bounded candidate validation, not an exhaustive search or a guarantee that a globally cheapest formulation exists. Candidates that fail constraints are rejected without applying them. Missing facts are not manufactured to make a goal pass.

For restaurant questions, Gemini may supply only bounded `production` arguments (batch grams, serving grams, servings, daily orders and operating days). The server validates/calculates them and the client calculates the visible result with its visit-local quotes. Provider-generated numeric cost fields are rejected. Large production quantities are never passed to the bowl application queue.

## Additive application and protection

An additive proposal's entries and `totalGrams` describe **only additions**. The server binds its base snapshot to the trusted request rather than trusting a provider base. The resulting recipe is validated through existing gram/count limits. A stale base cannot be applied after the Lab changes.

Confirmation explains that existing mixed ingredients remain. The existing queue pours only the added quantities through the unchanged PourController. New-batch proposals use the existing confirmed replacement flow. Both operations retain one bounded undo checkpoint, exactly-once acceptance, partial cancellation and storage compatibility. Zero-add cancellation restores the previous history; partially accepted additions remain undoable. No controller or photographic geometry was rewritten.

A demonstrated refresh regression was corrected in the orchestration hook: remaining pours now stop at `beforeunload`/`pagehide`, as well as link activation/popstate/unmount. This prevents the old document accepting another ingredient while its replacement is loading. Already accepted grams remain preserved. Comparison calculations are memoized to keep expensive analysis outside ordinary animation-frame renders.

## Restaurant calculator and arithmetic

Cost Estimate retains its exact-price form and now contains a scrollable Restaurant Cost Calculator in the same modal. It accepts production grams, portion grams, number of servings, daily orders and 1–31 operating days. TRY remains the convenient quote default; existing ISO currencies and visit-local pricing are preserved. Closing the modal returns focus without scrolling the bowl.

The calculator displays ingredient cost per gram, 100 g, kilogram, current recipe, serving, batch, day and month; required production for the entered serving count; complete servings in the selected batch; and scaled ingredient quantities. Unknown/partial prices and mixed currencies remain explicit rather than silently summing into a total. Labor, packaging, waste and storage-safety validation are excluded. Ingredient savings are never labeled net profit.

`shared/src/development.ts` extends the existing engines without changing their formulas. Production scaling distributes exact centigram remainders deterministically, breaking ties by identity, so quantities sum to the requested target. Production permits up to 1,000,000,000 g independently of bowl limits. Very small targets can round an individual production requirement to zero; those estimates are not interactive bowl additions.

Cost calculations reuse the existing engine's rational per-gram values. Fractions remain exact through scale/comparison; monetary display is rounded half-up to the existing currency precision. Rounded displayed per-gram costs are never reused to calculate a larger batch. Savings compare equivalent serving sizes or equivalent 100 g quantities, including differently sized original/proposed recipes. Zero original cost has unknown percentage reduction.

Executed synthetic examples (not Progress purchase prices):

- 300 servings × 30 g = **9,000 g** required production.
- Original **6 TRY/serving**, alternative **4.50 TRY/serving**, 300 daily servings and 30 days: **1.50 TRY/serving**, **25%**, **450 TRY/day**, **13,500 TRY/month** ingredient savings.
- 5 kg, 10 kg and 50 kg production scaling sums exactly without pouring those weights into the bowl.
- A smaller recipe with identical ratios has zero normalized savings.

## Atlas migration status

Executed `npx tsx server/src/scripts/migrateProductData.ts --dry-run` against the configured live Atlas database after a sandbox network failure was resolved with authorized network access. It reported **10 approved, 0 would update, 0 updated, 10 unchanged**. The previously prepared product-data migration is therefore applied for all ten approved products. No `--apply` command was issued and no records were modified. This does not independently verify label facts: Amba conflict, mustard energy review, missing values and illustrative flags remain intact.

## Verification and actual attempts

- Final root typecheck, zero-warning lint and all workspace production builds passed.
- **16 distinct focused unit cases passed across runs:** eight existing assistant cases and eight production/comparison cases.
- **20 distinct isolated server/provider cases passed across runs:** 17 existing assistant/provider/endpoint checks and three new trusted-base/operation/production checks. Test credentials/transports were isolated; no live emails or database writes.
- **12 distinct focused Chromium cases have passing coverage across runs:** nine existing assistant cases plus additive application, cost-modal geometry/local production and EN/AR/TR mobile/RTL cases. No unrelated full suite was run.

The initial 12-case run passed 10 and exposed an ambiguous old planning selector and timing-sensitive interruption assertions. The targeted follow-up passed proposal application and additive history but again found interruption timing. Tests now capture accepted grams at actual navigation/unload events rather than assuming driver calls always arrive after the first pour. One interrupted attempt overlapped the production build's HMR refresh and is explicitly not a clean run. The synchronized test then demonstrated an actual unload queue issue; after the orchestration fix, the final interruption case passed in **38.7 seconds**. Earlier TypeScript/lint errors in new code were fixed before final verification. Passing coverage across runs is not presented as one clean 12/12 command.

Only **one real assistant endpoint request** was made for Prompt 012; the preserved provider can retry once on explicit transient 500/503, keeping the verification within the two-generation-attempt ceiling. It succeeded with `gemini-3.5-flash-lite`: the physically mixed 50 g mayonnaise + 30 g hot chili + 20 g ketchup recipe received a valid **30 g mayonnaise additive proposal**, yielding **130 g**. The server accepted the creaminess goal and bound the original snapshot. A driver typo after saving the successful response stopped automatic capture; the saved genuine response was replayed for visual review without another provider call. Native pouring/history were independently verified by the focused browser fixture.

Screenshots were reviewed from the actual running application: desktop production modal, Arabic mobile cost modal and genuine-proposal comparison. Evidence lives in `test-results/development-012/`, including `comparison.png`, `production.png`, EN/AR/TR captures, `live-result.json`, `live-comparison.png` and final `audit.json`. Failed test traces/videos are retained in their separate `.cache/development-012-*` directories.

## Files and remaining scope

Added: `shared/src/development.ts`; `RestaurantCalculator.tsx`; assistant `DevelopmentControls.tsx`, `developmentDefaults.ts`, `RecipeComparison.tsx`; focused unit, server and browser development tests; this report.

Updated: shared assistant contracts/context/index; Gemini instructions/schema and server proposal evaluation; Lab application command/provider/orchestration; existing Cost Estimate, assistant drawer/cards/chat state, Optimize toolbar action, scoped assistant CSS and EN/AR/TR resources. Existing assistant/privacy/final-Lab test expectations were adjusted for the new controls. `AGENTS.md`, `PROJECT_CONTEXT.md`, `ROADMAP.md` and prior integration reports link to this report.

The final hash/environment audit reports 138 protected files unchanged, the actual environment fingerprint unchanged and zero key occurrences in 220 scanned frontend source/build files. It verifies protected assets, bowl/geometry, original pouring/mixing controllers, Home/Products/details, existing analysis formula files, authentication, Brevo, server models/configuration/services and secrets. Mixture transaction/orchestration changes are intentional and separately described above. No original product artwork was overwritten. Both development services remain on 5173/5000.

Proposed recipes remain AI-generated and untested. Production estimates do not establish commercial food safety, shelf life, pH, Scoville, measured sensory results or net profitability. Source label collection, formal allergen declarations, calibration, permanent saving, global optimization and Prompt 013 remain deferred. Confidential quotes stay local unless explicitly shared; local calculations work when Gemini fails.
