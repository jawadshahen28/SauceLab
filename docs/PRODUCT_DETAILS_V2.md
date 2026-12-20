# V2-004 Premium Product Details

Open [Hot Chili Sauce](http://localhost:5173/products/hot-chili) or select View Details from [Products](http://localhost:5173/products). This is a local design preview on `feature/light-mode`.

## Implementation

- `client/src/features/products/details/ProductDetailAdapter.tsx` maps the current catalog entry, language, serving ideas, product facts and four tabs. The related list excludes the current ID, prioritizes shared pairings and preserves catalog order within each group.
- `client/src/features/products/details/ProductDetailVisual.tsx` adapts the kit's DetailV2 gallery, tab controls and product composition. The existing route still controls loading and unknown slugs. Product changes reset gallery and tab selection. Related links use `productDetailsPath`. Use in Lab uses `productLabPath` without adding anything to the bowl.
- `client/src/features/products/details/product-detail.css` adapts the kit's stylesheet. The existing navigation, branding and footer receive the ivory palette only when the details article is present. No changes to shared layouts, global styles or other pages.
- `client/src/features/products/details/assets/food.png` and `silk.svg` match the supplied files by SHA-256. The stone, wings, bowl and pour come from separate positions in the transparent sprite. The screenshot, preview, duplicate brand assets and backup bottles are absent from the implementation.
- `client/src/features/products/details/useProductDetailData.tsx` sets the language and direction on each original ingredient list and avoids repeating the original serving basis when expanded. The panel retains field-level provenance, conflicting lists, original and normalized values, warnings and unknowns. Allergens remain visible outside the tabs. Measurements and pricing expand below the related products.
- `client/src/locales/{en,ar,tr}/translation.json` adds matching details-only keys. `tests/details-v2.spec.ts` exercises the redesign. `tests/product-details-polish.spec.ts` opens Nutrition before expanding its disclosures and saves captures separately from the previous design.
- Documentation changes are limited to this file, `AGENTS.md` and `docs/PROJECT_CONTEXT.md`. Existing work on Home, Products, the Lab and layout was left in place. No changes to backend, database, authentication, environment or dependency files. No push or deployment.

## Bottle audit

Every hero, available bottle thumbnail and related card uses `CanonicalProductImage` from the Products listing. Browser checks compared exact URLs against the listing. All files below are unchanged under `/assets/products-redesign/bottles/`. The photos keep their original proportions and orientation in Arabic. The CSS accounts for transparent margins at the cap and base.

| Product ID | Original image | Illustrative views beyond the bottle |
| --- | --- | --- |
| mexicano | mexicano.webp | None |
| barbecue | barbecue.webp | Wings |
| hot-chili | hot-chili.webp | Pour, wings, dip |
| hot-ketchup | hot-ketchup.webp | Pour, dip |
| ketchup | regular-ketchup.webp | Pour, dip |
| amba | amba.webp | None |
| mustard | yellow-mustard.webp | None |
| thousand-island | thousand-island.webp | None |
| sweet-chili | sweet-chili.webp | Pour, wings, dip |
| mayonnaise | real-mayonnaise.webp | None |

[All ten bottles on the stone](screenshots/details-v2/bottle-comparison.png) include the black barbecue cap, green hot ketchup cap and red regular ketchup cap. Each photo is the actual catalog artwork. No standalone garlic, peppers or vegetable garnish appear beside the bottle or bowl. Printed ingredients remain on the packaging. For products without suitable serving photos, the gallery controls are omitted. The real 380 g net weight, category, serving suggestions, Lab action and catalog links replace the mockup's unsupported claims, commerce and ratings.

## Visual checks

The [approved image](../details-v2-kit/reference/approved.webp) guided composition. The [local kit preview](screenshots/details-v2/kit-preview.png) was also opened in Chromium and its thumbnail states inspected. At 1112 × 625 the checked Arabic view places the cap near y=65, bottle bottom near y=385, tabs near y=392 and panel near y=425. The corresponding approximate positions in the reference are 62, 385, 392 and 425. Actual typography, names, artwork, navigation items, serving illustrations and available actions differ from the concept.

Initial inspection caught an outline across the page, a related row below the frame, limited cap clearance on some originals and tight controls at 320 px. Adjustments to focus styling, panel height, transparent margin compensation and small-screen actions address these. The desktop rail stays physically right of the product. Small screens use a horizontal rail and a two-column tab layout.

Local evidence is under `docs/screenshots/details-v2/` and is ignored by Git.

| View | Screenshots |
| --- | --- |
| Arabic 1112 × 625 | [Before](screenshots/details-v2/before-ar-1112.png) · [Guest](screenshots/details-v2/after-ar-1112.png) · [Account fixture](screenshots/details-v2/signed-ar-1112.png) |
| Desktop 1440 × 900 | [English](screenshots/details-v2/after-en-1440.png) · [Arabic](screenshots/details-v2/after-ar-1440.png) |
| Turkish 1366 × 768 | [Desktop](screenshots/details-v2/after-tr-1366.png) |
| Tablet 768 px | [Turkish](screenshots/details-v2/after-tr-768.png) · [Arabic](screenshots/details-v2/signed-ar-768.png) |
| Mobile 390 px | [English](screenshots/details-v2/after-en-390.png) · [Arabic](screenshots/details-v2/after-ar-390.png) · [Turkish](screenshots/details-v2/signed-tr-390.png) |
| Gallery | [Pour](screenshots/details-v2/gallery-1.png) · [Wings](screenshots/details-v2/gallery-2.png) · [Dip](screenshots/details-v2/gallery-3.png) |
| Other tabs | [Conflicting labels](screenshots/details-v2/tab-amba.png) · [Original nutrition basis](screenshots/details-v2/tab-barbecue.png) · [Uses](screenshots/details-v2/tab-hot-chili.png) |
| Current development environment | [Bundled catalog and visible retry](screenshots/details-v2/local-fallback.png) |

Full-page Arabic captures at 1112 px were byte-identical before and after for both [Home before](screenshots/details-v2/before-home.png) / [Home after](screenshots/details-v2/after-home.png) and [Products before](screenshots/details-v2/before-catalog.png) / [Products after](screenshots/details-v2/after-catalog.png).

## Verification and limits

- Root `npm run typecheck`, `npm run lint` and `npm run build` passed. An earlier lint process encountered a temporary capture script moved while it ran. The rerun completed with zero warnings.
- Twelve distinct focused Chromium cases passed across two groups. Five in `tests/details-v2.spec.ts` cover responsive imagery, keyboard tabs, gallery wraparound, related navigation and reset, exact catalog art, retry and persistence. The signed-in fixture checks six widths in each language with no page or console errors or viewport overflow.
- Five in `tests/product-details-polish.spec.ts` and one each in `tests/nutrition.spec.ts` and `tests/catalog-api.spec.ts` cover all 30 product/language handoffs, zero initial bowl quantity, supplied values, unknowns, conflicting evidence, nutrition and missing routes. Repeated runs are excluded from the count.
- The original services remained on 5173 and 5000. Both direct and proxied health endpoints returned exactly `{"status":"ok","service":"SauceLab API"}`. Readiness reported MongoDB `not_configured`. The live Products endpoint returned 503. The live page therefore showed the existing fallback notice and Retry. Network errors for unavailable services and the expected guest authorization response were visible in guest checks. Successful catalog and account states used isolated Playwright responses and the project's existing seed records. No live database verification or writes took place.
