# SauceLab Flavor Engine v1.0

Implemented by Prompt 009, December 8, 2026. Pure deterministic TypeScript in `shared/src/analysis`, used identically by React and Express. No provider, network, random number or current-time dependency is involved in analysis. The existing mixture engine remains authoritative for hundredth-gram quantities, totals and limits. Pouring/stirring presentation and draft persistence remain independent.

## Architecture and versions

- `types.ts`: strict Zod request/result, per-field profile, price and future experiment contracts.
- `provenance.ts`: verified label, documented experimental, uncalibrated heuristic, user-entered price and unknown metadata.
- `profiles.ts`: 22 centralized analytical profiles, referencing the ten existing Progress IDs and twelve existing `proposed-*` supporting IDs. No duplicate products, database seed or live writes.
- `flavorEngine.ts`: sensory weighting, coverage, assumption bounds, categories, notes, texture, allergens and future evidence matching.
- `costEngine.ts`: exact BigInt rational decimal accounting and currency rounding.
- `shared/src/visualColor.ts` and `labVisuals.ts`: the existing Prompt 008 linear-light color algorithm and earlier editorial swatches/flow presets, moved without changing the algorithm. The original client import remains a re-export; bowl and analysis use the same implementation.
- `server/src/{routes,controllers,services}/analysis.ts`: guest JSON analysis endpoint and fixed trusted registry.
- `client/src/features/lab/FlavorAnalysis.tsx`: memoized committed-composition analysis, compact summary, accessible details and visit-local manual pricing. `client/src/services/analysis.ts` is the validated optional API entry point; the live Lab does not call it per change/frame.

Engine version: `saucelab-flavor-1.0.0`. Bundled registry version: `category-heuristics-1.0.0`. Each input profile and each individual field also carries its own profile version; result `profiles` lists the actual versions used. Change model/profile versions when changing assumptions. Canonical ASCII identity ordering makes accumulation and output independent of input order. No timestamps are generated in results. Identical validated entries, profile versions, prices and evidence produce identical results.

## Provenance and data truth

Every sensory/chili score, pungency character, concentration model, artistic swatch/flow and allergen declaration supports source type, reference, verification, profile version, optional update timestamp and methodology notes. Scores additionally support an uncertainty interval. Unknown fields have `value: null`, unknown provenance and no invented score interval. Numeric zero is an explicit supported or heuristic score; missing is never automatically zero.

Current numerical scores are **uncalibrated category-level heuristic assumptions**. They do not describe measured properties of these particular Progress products. Sensory values are relative intensities on 0–10, not sugar, salt, acid, fat or capsaicin concentrations. A model score, artistic color or completed stirring animation confers no lab-tested status.

All current product-specific manufacturer allergens remain unknown. The legacy nullable MongoDB sensory/allergen/price fields are not silently promoted into the new registry; they lack the necessary per-field/formulation provenance. A future audited adapter must explicitly map supported fields and versions. Offline and database-backed catalogs currently use the exact same independent analytical registry.

## Mathematical model

For dimension `d`, ingredient `i` has canonical integer hundredth-gram weight `wᵢ`, known score `sᵢ,d` or null, and heuristic effective-weight factor `fᵢ,d` (default 1, bounded 1–4).

```text
known-only score(d) = Σknown(wᵢ × fᵢ,d × sᵢ,d) / Σknown(wᵢ × fᵢ,d)
known mass coverage(d) = Σknown(wᵢ) / Σall(wᵢ)
source coverage(d, source) = Σknown-from-source(wᵢ) / Σall(wᵢ)
unknown mass coverage(d) = Σunknown(wᵢ) / Σall(wᵢ)

full-mixture lower bound(d) = Σall(wᵢ × fᵢ,d × lowerᵢ,d) / Σall(wᵢ × fᵢ,d)
full-mixture upper bound(d) = Σall(wᵢ × fᵢ,d × upperᵢ,d) / Σall(wᵢ × fᵢ,d)
```

Known heuristic values use provisional `[max(0,s−2), min(10,s+2)]` assumption intervals. Unknown values use possible `[0,10]` contributions. A known score without an interval contributes its supplied score as both bounds. These are deterministic **model-assumption bounds, not statistical confidence intervals**. Known-only means can fall outside full-mixture intervals when effective coverage is very small; they describe different denominators. Empty scores/intervals are null; all-unknown nonempty mixtures have null score and `[0,10]` possible range. Output scores/bounds round to three decimals, UI values to one; profile assumptions are integers. Scaling all amounts by the same factor preserves sensory estimates and source fractions within existing gram limits.

Coverage denominators use the mixture module's shared `totalWeightUnits` helper directly. They never multiply decimal grams back into integer units: amounts such as 0.29 g otherwise introduce floating-point error that can incorrectly exceed 100%, hide a complete radar or fail strict response validation. Unit tests sweep every hundredth from 0.01–1.00 g plus larger edge values; API and browser regressions explicitly cover 0.29 g. Quantity limits, arithmetic and visual color behavior remain unchanged.

Coverage always uses real mass, never concentration factors. Verified label, experimental, heuristic and unknown coverage remain separate. Coverage is not prediction accuracy. Entirely heuristic mixtures visibly remain provisional, including when some dimensions are missing. Incomplete means are identified as known-only, with missing ingredient IDs and full-mixture bounds. Dimension statuses distinguish insufficient, partial, provisional, experimental and source-supported data. Experimental coverage does not validate a mixture prediction.

## Provisional profiles

Columns: sweetness, heat/pungency, sourness, saltiness, smokiness, creaminess. `?` means unknown. Every number, including zero, is an uncalibrated culinary category assumption with the broad interval above. Exact formulations are unverified, especially Mexicano and Amba. Profile values are centralized and replaceable field by field.

| Stable ingredient ID | Kind | Six scores | Chili-style heat |
|---|---|---|---|
| mexicano | sauce | ?, 5, ?, ?, ?, ? | ? |
| barbecue | sauce | 7, 1, 4, 4, 7, 1 | 1 |
| hot-chili | sauce | 3, 8, 5, 4, 0, 0 | 8 |
| hot-ketchup | sauce | 7, 5, 6, 4, 0, 1 | 5 |
| ketchup | sauce | 7, 0, 6, 4, 0, 1 | 0 |
| amba | sauce | 2, 4, 8, ?, ?, 1 | ? |
| mustard | sauce | 1, 6, 7, 4, 0, 2 | 0 |
| thousand-island | sauce | 5, 1, 4, 4, 0, 7 | 0 |
| sweet-chili | sauce | 8, 4, 4, 3, 0, 1 | 4 |
| mayonnaise | sauce | 1, 0, 3, 3, 0, 9 | 0 |
| proposed-paprika | dry spice | 2, 2, ?, 0, ?, 0 | 2 |
| proposed-black-pepper | dry spice | 0, 8, ?, 0, 0, 0 | 0 |
| proposed-garlic-powder | dry spice | 2, 5, ?, 0, 0, 0 | 0 |
| proposed-chili-flakes | dry spice | 1, 9, ?, 0, 0, 0 | 9 |
| proposed-onion-powder | dry spice | 4, 1, ?, 0, 0, 0 | 0 |
| proposed-oregano | dry spice | ?, 0, ?, 0, ?, 0 | 0 |
| proposed-honey | sweetener | 10, 0, 1, 0, 0, 1 | 0 |
| proposed-lemon-juice | acidic liquid | 1, 0, 10, 0, 0, 0 | 0 |
| proposed-vinegar | acidic liquid | 0, 1, 10, 0, 0, 0 | 0 |
| proposed-olive-oil | liquid extra | 0, 0, 0, 0, 0, 2 | 0 |
| proposed-fresh-garlic | other / dry visual | 1, 7, ?, 0, 0, 0 | 0 |
| proposed-water | neutral diluent | 0, 0, 0, 0, 0, 0 | 0 |

The six proposed spices and six extras are unchanged. Oregano aroma, garlic character and other characteristics outside the six axes are not fabricated as numerical aroma scores. Future umami/bitterness/aroma and target flavor profiles can extend the versioned dimension contracts; no optimization is implemented.

Concentration factors: dry black-pepper and chili-flake heat/pungency ×3; garlic-powder heat/pungency ×2; other factors ×1. Chili-style heat uses the same factor as that ingredient's heat dimension; non-chili pungency has a separate zero/unknown chili score. These are bounded effective weights, not measured potency multipliers. They affect both numerator and denominator, so outputs remain on 0–10. They are configurable in the profile and validated within 1–4, ready for later calibration. No unsupported chemistry/nonlinear interaction model is used.

## Categories and summaries

`ENGINE_CONFIG` centralizes thresholds. Intensity bins are `[0,2) very low`, `[2,4) low`, `[4,6) moderate`, `[6,8) high`, `[8,10] very high`. Chili heat bins are `[0,2) mild`, `[2,5) medium`, `[5,8) hot`, `[8,10] very hot`. Categories require at least 80% known **actual mass**; less is unknown/limited. Incomplete categories remain flagged limited. Main heat/pungency and separate chili-style heat prevent treating mustard/pepper/garlic pungency as capsaicin heat. There is no SHU conversion or dietary/medical recommendation.

Dominant notes are the top two dimensions with at least 80% known mass, score ≥2 and within 2 points of the highest. Ties use fixed dimension order. Localized templates name these characteristics without claiming the engine tasted the recipe. Distribution shares normalize eligible dimensional intensity scores; they are not ingredient proportions or chemical percentages. There is no universal balance or taste-quality score.

## Color and apparent texture

Color is the unchanged Prompt 008 integer-gram weighted, canonical-order linear-light sRGB estimate, with unknown swatch coverage. The final bowl, analysis and future consumers call the same function and shared swatches. Before mixing, the bowl intentionally shows separate deposits; the panel reports the predicted illustrative final color. Mixing never changes analytical composition.

Apparent texture requires full visual-flow mass coverage. Dry-only → dry blend; ≥40% dry with liquid → granular; otherwise ≥60% thick/medium/light → thick-looking/smooth-looking/light-looking; ambiguous results → unknown. This conservative descriptor is illustrative, not measured viscosity/density, emulsion behavior or guaranteed physical texture. Real texture depends on formulation, water content, temperature, interactions and preparation.

## Exact cost calculations

Manual price input has stable source/ID, nonnegative decimal-string package price (up to 9 integer and 6 fraction digits), package grams (0.01–1,000,000,000, at most two decimal places), and a supported uppercase ISO currency code. A zero **entered** purchase price is permitted. Missing is not zero. Strict schemas reject arbitrary provenance on HTTP inputs; server tags them user-entered/unverified.

```text
cost per gram = package purchase price / package weight in grams
ingredient cost = used grams × cost per gram
known subtotal(currency) = Σunrounded ingredient costs in that currency
```

BigInt rational arithmetic preserves decimal input exactly; the API serializes cost-per-gram numerator/denominator strings, rounded ingredient-cost strings and subtotal strings. Subtotals round once, half up, to the currency's supported minor-unit digits (usually 2; pinned zero/three-digit exceptions). Rounded item amounts may therefore differ from a final once-rounded subtotal. No binary-float money sum, exchange service or currency conversion exists. Missing prices produce only known subtotals with missing identities and mass coverage. Different currencies produce separate subtotals and `total: null`, even if all ingredients are priced. Complete total exists only when every ingredient is priced in one currency.

Pricing is optional, available to all account modes, held in component memory for this visit, cleared across account scope remounts and absent after refresh. It does not alter product records, drafts/history or composition; values are explicitly user-entered. Synthetic USD 3.80 / 380 g × 50 g = USD 0.50 is used only by tests and labeled screenshot fixtures, never seeded as a Progress price. Portion costs, restaurant pricing and production scaling remain deferred.

## Allergen foundation

Declarations have separate contains and mayContain lists, formulation, label version and field provenance. Only verified manufacturer-label declarations aggregate; unverified, heuristic or absent declarations remain unknown. Aggregate results preserve each source, may-contain separately and unavailable ingredient identities. Even complete declared coverage cannot guarantee allergy safety or rule out cross-contact. The UI prominently states: “Allergen information is incomplete. Always check the original product labels.” Nothing is inferred from names such as mayonnaise or mustard. All actual bundled declarations remain unknown pending [back-label collection](PRODUCT_DATA_COLLECTION.md).

## API and security

`POST /api/analysis/mixture`, JSON `{ entries: [{ ingredientId, sourceType, grams }], prices?: [{ ingredientId, sourceType, packagePrice, packageGrams, currency }] }`; response `{ data: AnalysisResult }`.

Public/guest operation needs no JWT, database, Gemini key or account change. Same strict shared contracts and existing centralized validation/errors, Helmet, 100 KB JSON limit and CORS apply. Route limit: 60/minute/IP within existing 120/minute/IP API limit. Results are `no-store`. Unknown registry IDs return 400 `UNKNOWN_INGREDIENT`; malformed/invalid/duplicate/over-limit values or client-supplied profiles/evidence/provenance return 400 `VALIDATION_ERROR`; non-JSON returns 415 `JSON_REQUIRED`; rate limit returns 429. Empty entries are a supported 200 empty result. Existing limits stay 40 distinct entries, 5,000 g each and 10,000 g total. The registry currently recognizes 22 identities, without creating database Ingredient records.

No DB schema/migration/record, auth/session/verification logic, environment, asset, LAN/firewall or dependency change is required. No automated test sends real email or writes Atlas.

## Live UI and future evidence/provider boundary

The compact section follows Current Mixture's history/reset controls. Default: provisional status, dominant notes, chili category, artistic color and incomplete-allergen warning. Details: radar only when all six axes have complete known values; unknown axes are never zero-filled. Horizontal semantic meters and text provide values, categories, intervals and known coverage. Nested sources explain each source fraction, missing IDs, assumptions, factor model and versions. Optional pricing and allergen details stay collapsed. Native details support keyboard and focus. EN/AR/TR keys align, logical layout retains RTL, numeric price/hex values use LTR isolation. Empty state invites additions and shows no fabricated result.

Only committed entries and active price inputs drive the memoized engine. Typing an unapplied quantity does nothing; add/edit/remove/undo/redo/reset/restore recalculate. Stirring, cancellation, completion and animation frames cannot change quantities or analysis. No API request is sent on quantity input or animation frames. All current Guest/Personal/Restaurant boundaries are retained.

Full-suite regression review found that an intentional guest-to-account import could wait for catalog readiness before persistence, so an immediate document navigation could lose the ephemeral transfer intention. The existing provider now persists that already-validated imported composition in its layout effect before paint, even while the catalog is loading; catalog reconciliation follows when ready. Guest removal still occurs only after successful account persistence, and unreadable storage/account isolation protections remain. The existing account/blend regression now deliberately holds catalog responses across login and reload. No backend authentication or session behavior changed. The existing mixing fixture explicitly waits for an enabled Mix command before invoking its duplicate guard test. Browser execution uses one worker to avoid request bursts against the unchanged API limit.

Ordinary restored drafts are not rewritten merely because readiness changes. Persistence requires a committed change, catalog reconciliation that actually removes unavailable data, or an intentional guest import/conflict choice. This preserves stored bytes and avoids racing an external draft replacement during startup; unsupported/malformed restoration still leaves the original bytes untouched until a real change.

`ExperimentEvidence` prepares exact composition, profile versions, protocol, methodology, evaluator count, date, scores with provenance, media and notes. Existing `Experiment` already retains immutable verified evidence, procedure, anonymous sensory ratings and separate physical measurements. A future audited adapter must map these fields without treating sourness as pH or old profiles as new measurements. Supplied evidence is matched by exact stable identities/gram quantities and reports profile-version agreement; it does not modify predictions, calibrate models or assert scientific validation. No fictional evidence is bundled or exposed as a client-authorized input.

The structured result supplies identities/weights, actual profile versions, sourced per-field contributions, missing values, coverage, assumption bounds, limitations and model methodology for a future provider. A future Gemini adapter must explicitly instruct that heuristics are untested assumptions, coverage is not confidence, artistic values are not physical measurements, and unknown allergens/prices must remain unknown. No Gemini, key generation, recipe generation, optimization, model training, calibration or permanent recipe saving is implemented.

## Verification and evidence

Executed December 8, 2026:

| Check | Actual result |
|---|---|
| `npm run typecheck` | Passed after the final centigram/persistence changes; shared/client/server and test/config types |
| `npm run lint` | Passed with zero warnings |
| `npm run build` | Shared/client/server production builds passed |
| `npm run test:unit` | **54 passed**, including 25 new analytical cases and every existing mixture/storage/pouring/mixing case |
| `npm run test:api` | **36 passed**, including nine new guest-analysis cases; fresh loopback MongoDB/injected email for existing account/model tests |
| First complete browser command, two workers | **68 passed, 3 failed** in 6.4 minutes; readiness fixture race, delayed-catalog guest transfer, and actual 429 bursts in a navigation check |
| Focused persistence/readiness regressions | **2/2 passed** in 39.2 seconds; account case deliberately holds catalog responses across intentional login and document navigation |
| Second complete browser command, one worker | **69 passed, 2 failed** in 9.2 minutes; both were the new readiness helper's English-only button lookup in AR/TR. Corrected to use the shared control. All other cases passed, including the strengthened transfer case and navigation under the unchanged limiter. |
| Focused centigram edit + corrected EN/AR/TR mixing matrices | **4/4 passed** in 1.1 minutes |
| Third complete browser command after centigram correction | **70 passed, 1 failed** in 14.7 minutes. An isolated auth proxy received `ECONNRESET` on GET `/auth/me` during the Turkish form matrix; all application analysis, account transfer, pouring/mixing and other cases passed. The test proxy now permits one network retry for GET only and uses a longer local idle timeout; mutation/email requests are never replayed. Production auth and API limits are unchanged. |
| Turkish auth matrix after isolated-proxy correction | **1/1 passed** in 29.6 seconds |
| Additional full attempt | Interrupted, not counted as a completed suite. Found a restored-draft write/readiness race in the unsupported-blend case; the run also recorded an abnormal 1.2-hour test/worker timeout. Ordinary unchanged drafts now require a real change before persistence. |
| Final storage/delayed-catalog regressions after persistence correction | **2/2 passed** in 33.5 seconds; root typecheck, lint and builds then passed again |
| Subsequent full attempt | Interrupted after a recovery fixture received a live 429; not counted as a completed run. Auth-only UI tests now use canonical catalog fixtures, and the offline-recovery test supplies its own valid success response. Native continuous Lab tests and final live service checks still use the actual API; production limiters are unchanged. |
| Focused fixture-isolation checks | **3/3 passed** in 32.6 seconds; test TypeScript and ESLint checks passed |
| Final complete browser command | **71/71 passed, 9.4 minutes**, exit 0, one worker, no test retries: `npm run test:e2e -- --output=test-results/prompt009-final-suite --max-failures=1`. All cases ran; stop-on-first-failure was not triggered. |

The first new API run also found invalid quantities escaping a total-weight schema refinement as a 500. The refinement now safely returns a 400; complete API reruns passed. An independent centigram sweep found floating-point reconstruction of coverage totals failing at valid 0.29/0.57/0.58/1.13 g. Coverage now uses shared integer totals; 0.01–1.00 g and large-edge unit checks, an API regression and a committed UI edit cover this behavior. Tests retain all previous repeated-pouring/mixing assertions, with an explicit readiness wait added to their shared mixing fixture.

The required continuous workflow uses the actual development site and live catalog, native UI clicks and real browser time with reduced motion disabled: reset → 50 g mayonnaise → 30 g chili → 20 g mustard = **100 g**; mix leaves the analytical signature and total unchanged while a spoon/marbling appears; add 10 g chili = **110 g**; undo restores the exact 100 g signature; redo and refresh restore the exact 110 g signature; reset restores empty analysis. It asserts bowl-final color equality with the analytical swatch, UI/API/shared-engine parity and no per-change analysis API calls. Synthetic pricing separately verifies USD 3.80 / 380 g × 50 g = USD 0.50 through the real optional form, without storing a product price.

Analysis viewport checks cover EN/AR/TR at 1920, 1440, 1366 × 768, 1024, 768, 390 and 360 pixels, keyboard expansion/collapse, aligned keys, refresh persistence, RTL, six semantic meters and no horizontal overflow. Existing pouring/mixing tests retain their broader sizes, real-time replay, pointer/touch, reduced-motion and interrupted-history checks. These are Chromium viewport/touch-emulation checks, not physical device or application FPS benchmarks.

Reviewed screenshots under `test-results`:

- Empty: `analysis-009-empty.png`; single ingredient: `analysis-009-single.png`.
- 100 g composition/compact analysis: `analysis-009-multi.png`; expanded: `analysis-009-details.png`.
- Missing sensory values and mass/source coverage: `analysis-009-provenance.png`.
- Unavailable verified manufacturer declarations: `analysis-009-allergens.png`.
- Clearly user-entered synthetic test cost: `analysis-009-synthetic-user-price.png`.
- English mobile: `analysis-009-en-390.png`; laptop details: `analysis-009-en-1366.png`.
- Arabic RTL: `analysis-009-ar-390.png`; Turkish: `analysis-009-tr-390.png`.
- Restored 110 g: `analysis-009-restored-110g.png`.

`test-results/flavor-009-continuous.webm` is the actual uninterrupted development-browser recording of the required flow, copied from the completed browser case; no fake clock is installed. Earlier headed analysis checks independently passed that continuous flow. Full-page screenshots blur focus and return to document top to avoid sticky-header capture artifacts; the live UI and bowl layers are unchanged by capture.

The final recording is approximately 3.60 MB and comes from the final passing full suite. `test-results/flavor-009-results.json` records actual development-API outputs for the matching 100 g and 110 g compositions and asserts exact equality with the local shared engine. The 100 g provisional scores are sweetness 1.6, heat/pungency 3.6, sourness 4.4, saltiness 3.5, smokiness 0 and creaminess 4.9; separate chili heat is 2.4 (medium), artistic color `#dfb98a`. At 110 g, scores are 1.727, 4, 4.455, 3.545, 0 and 4.455; chili heat is 2.909 and color `#ddb385`. These are model outputs, not experimental measurements. The artifact separately identifies the synthetic price fixture.

Final direct/proxied service checks passed: exact health JSON at 5000 and through 5173; `/lab` 200; readiness connected; MongoDB source with exactly ten approved unique public IDs in catalog order; normal and pending guest-session endpoints both return expected 401. Complete environment fingerprint is unchanged, and JWT/independent verification/Brevo settings remain configured without revealing values. No live writes or real emails occurred; no account/schema, dependency, imagery, LAN/firewall or deployment changes. Both development services remain running at **http://localhost:5173/lab** and API **5000**. Safe result summary: `.cache/prompt009-final-state.json`.

A fresh independent Atlas driver audit encountered a DNS `ETIMEOUT`; final database verification uses the successfully connected live application's readiness/catalog contract, not a claimed new raw collection/account audit. No direct count of accounts or new real-email delivery is claimed. Existing authentication/email behavior passed against isolated fixtures, with retained live configuration only. All pending label collection and uncalibrated-model limitations above remain open.
