# Prompt 012.2 — serving cost calculator and Lab toolbar

Implemented December 12, 2026. This supersedes the primary Cost Estimate modal described in Prompt 012; advanced restaurant calculations remain in the existing assistant's expandable production workflow.

## User experience

The toolbar follows the original supplied reference, `lab-final-kit/reference/target.png`: a separate warm charcoal Recipe Tips section and a unified actions surface, approximately 30/70 of available desktop width with a 22 px gap. The 82 px surfaces contain an emerald outlined Save pill, clickable gold cost section, orange Optimize pill and thin gold separators. Save remains disabled and explicitly says Coming soon. Tips expands actual catalog pairing suggestions and their editorial-source disclosure. Mobile stacks the sections and wraps the actions without horizontal overflow.

The centered 640 px calculator uses the requested charcoal/emerald/gold palette, rounded corners, blurred backdrop and scrollable 90dvh content. It shows actual mixture weight/count, every current sauce/spice/extra with its approved thumbnail, actual grams and percentage, and automatic purchase-price inputs. Package weights accept g or kg; no package size or purchase price is assumed. A local SVG depicts a serving cup without replacing any approved artwork.

Serving weight defaults to 20 g with 20/30/50/100 g shortcuts and custom centigram input. Optional empty-cup/lid cost is blank by default; blank means excluded and an explicit zero means included at zero cost. Results show the total cup cost, ingredient/packaging breakdown, and ingredient-only costs per 100 g and kilogram. No forecasts or production statistics are required. Prices and serving preferences survive modal close/reopen during the current scoped Lab visit.

Missing or invalid quotes are highlighted and counted in the primary result. Empty prices never become zero; explicit zero quotes work. An invalid edit suppresses that quote's result rather than retaining a stale previous cost. Other ingredient inputs remain intact. Current composition changes immediately recalculate the toolbar; newly added unpriced ingredients make it incomplete.

## Exact arithmetic and currency

The unchanged exact-decimal engine supplies validated purchase quotes and rational cost-per-gram rates. The presentation adapter `servingCost.ts` composes the current mixture ratio, serving weight and optional packaging as BigInt fractions. Packaging is added before final half-up display rounding. Existing `restaurantCalculation` supplies serving/100 g/kg ingredient costs. Rounded monetary strings are never used as calculation inputs. Currency formatting preserves the exact rounded integer and fractional digits without converting the full monetary value to a floating-point number.

Only TRY, ILS and USD are offered. The initial selection uses an existing single compatible quote currency or defaults to TRY. Editing pins that currency. Switching with entered prices or packaging requires confirmation; incompatible quotes and cup cost are cleared, while weights and compatible quotes remain. Cancellation preserves the current quote values. No exchange-rate conversion or silent relabeling occurs. The shared engine's legacy ISO support is untouched; incompatible existing quotes are retained and disclosed until explicitly replaced/cleared, and are excluded from this single-currency calculation.

Synthetic verification (isolated tests only, never prefilled into the normal calculator):

| Input/result | Verified value |
| --- | --- |
| Mixture | 60 g mayonnaise + 40 g ketchup |
| Purchase quotes | 150 TRY / 3 kg; 100 TRY / 3 kg |
| 20 g sauce | 0.866666… TRY → **0.87 TRY** |
| Ingredient cost / 100 g | **4.33 TRY** |
| Ingredient cost / kg | **43.33 TRY** |
| 20 g with 0.30 TRY cup | **1.17 TRY** |
| 30 g sauce / with same cup | **1.30 TRY / 1.60 TRY** |

Unit coverage also verifies g/kg equivalence, small spice packages, explicit zero, missing prices, invalid/empty values, changed composition and adding packaging before rounding.

## Assistant and protected features

Optimize Cost with AI prepares the existing composer with the similar-estimated-flavor cost goal, actual serving weight and selected currency. It does not send automatically. The existing external-processing consent, separate purchase-data permission, validation, native proposal comparison and application remain authoritative. Purchase quotes stay private unless explicitly shared. The assistant markup and CSS are unchanged; its only source addition consumes the local handoff once. Advanced production inputs/calculations remain in the unchanged RestaurantCalculator and assistant production response flow.

The bowl/workspace markup, photographic geometry, images, pouring/mixing controllers, Flavor/Nutrition/Allergen/Cost engines, provider configuration/instructions, backend, auth, Brevo and environment are protected by baseline hashes. Existing EN/AR/TR content is preserved; only aligned costCalculator keys were added. No live Gemini request, live database write, real email, dependency installation, paid service or Prompt 013 work occurred.

## Visual evidence

Actual browser captures reviewed against the reference:

- [Toolbar 1440 × 810](../test-results/cost-0122/toolbar-1440.png), [1920 × 1080](../test-results/cost-0122/toolbar-1920.png)
- Calculator: [English](../test-results/cost-0122/calculator-en.png), [Arabic RTL](../test-results/cost-0122/calculator-ar.png), [Turkish](../test-results/cost-0122/calculator-tr.png)
- [Complete prices and cup result](../test-results/cost-0122/complete-prices.png), [missing spice input](../test-results/cost-0122/missing-spice.png), [incomplete result](../test-results/cost-0122/missing-prices-result.png)
- Mobile 390 px: [EN](../test-results/cost-0122/mobile-en.png), [AR](../test-results/cost-0122/mobile-ar.png), [TR](../test-results/cost-0122/mobile-tr.png)
- [Empty recipe](../test-results/cost-0122/empty.png), [final source/environment/service audit](../test-results/cost-0122/audit.json)

Native modal tests compare the bowl's full bounding box before/after opening with exact equality. They also verify return focus/Escape, three currency choices, confirmed clearing, all ingredient rows, localization/RTL, no mobile overflow, visit-local persistence and privacy-preserving mocked AI handoff. Desktop toolbar height is asserted between 76 and 84 px.

## Changed files and verification

Application files: `CostEstimate.tsx` and new `servingCost.ts`; new scoped `cost-calculator.css`; `FlavorAnalysis.tsx` removes its old one-at-a-time pricing presentation; `analysisContext.ts` / `LabAnalysisProvider.tsx` add the scoped handoff; `AssistantDrawer.tsx` receives that handoff; `InteractiveLabPage.tsx` groups the toolbar and tips; EN/AR/TR translation JSON files add the new key group.

Tests: new `cost-polish.spec.ts`, `unit/serving-cost.test.ts` and `helpers/quotes.ts`; existing analysis, assistant, Gemini, final-Lab and development tests use the current price-entry controls and contextual advanced calculator. Documentation: this report, AGENTS.md and PROJECT_CONTEXT.md.

Root typecheck, zero-warning lint, all production builds and the five focused arithmetic unit tests passed. Final client production compilation, root lint and tools TypeScript checks also passed after the keyboard/handoff refinements.

**13 distinct focused Chromium cases have passing coverage across the documented runs**: eight new calculator/toolbar cases and five existing cost-related integration cases. The first browser attempt passed 5/7 and exposed test synchronization/localized-unit assumptions. The next passed 6/7; its remaining selector omitted the existing `proposed-` spice ID. A selected follow-up passed 4/5, including the corrected spice case, native proposal application, privacy and advanced production; its remaining failure was a currency-symbol selector encoded as `?`. After correcting that selector, the final two-case analysis/pricing follow-up passed 2/2 in 41.3 seconds. Currency-confirmation keyboard focus passed 1/1 in 21.7 seconds. The final stale-panel handoff check passed 1/1 in 11 seconds after correcting its Close button name. No quantity, confirmation, privacy, focus or numerical assertion was weakened. No combined clean 13/13 command or unrelated full suite is claimed.

The final audit reports zero protected changes, identical workspace/assistant markup and nutrition presentation, unchanged existing localization values and an unchanged actual environment fingerprint. No Gemini key occurred in the 139 scanned frontend source/build files. Frontend and exact direct/proxied health contracts returned 200. Evidence: `test-results/cost-0122/audit.json`; test traces are retained separately under `.cache/cost-0122-*`.

The calculator uses the engine's existing limits: prices up to six decimal places and positive weights at 0.01 g precision, with bounded quantities. It is an ingredient-and-cup estimate, excluding labor, tax and overhead. No physical mobile keyboard was tested. Permanent saving remains unavailable; pricing is visit-local. Both development services remain available on 5173/5000.
