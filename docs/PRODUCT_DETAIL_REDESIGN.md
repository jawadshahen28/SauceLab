# Product Details redesign — Prompt 016.7

Implemented December 14, 2026 across the ten existing detail routes. The supplied React/TypeScript/CSS starter is adapted to the current catalog and translations, using the approved original bottle photography. Routes, catalog loading/fallback behavior and exact Use in Lab selection links are retained.

## Presentation and reference comparison

The page uses the supplied kitchen image (byte-identical to the existing experiments kitchen), a framed original bottle, illustrative CSS presentation platform, transparent culinary decorations, emerald/golden lighting, large localized title, compact weight/flavor facts, food pairing badges and emerald/gold navigation links. The information grid follows the reference's four-column grouping, with two-column tablet and single-column mobile layouts. Arabic mirrors the composition and navigation arrows.

- [Approved reference](../product-detail-kit/reference/approved.png)
- [Before, Arabic desktop](screenshots/product-details/before-ar-1440.png)
- [Live final, Arabic at reference width](screenshots/product-details/live-ar-1672.png)
- [Live final, Arabic mobile](screenshots/product-details/live-ar-390.png)
- [Live final, English desktop](screenshots/product-details/live-en-1440.png)
- [Live final, English mobile](screenshots/product-details/live-en-390.png)
- Additional EN screenshots cover every product on desktop/mobile; AR/TR captures cover Hot Chili, Amba, Mustard and Mayonnaise in [the screenshot folder](screenshots/product-details/).

Reference comparison was visual, not a claim of pixel identity. The original bottles intentionally replace the kit's retouched references. The kit provides no photographic platform; its CSS platform is refined with texture and contact shadows. Supplied transparent ingredient decorations have a localized styling-only caption and do not assert the product contains those ingredients. Existing navigation/footer remain unchanged.

## Product truth

Each page reads its own existing catalog record, including names, descriptions, original image, 380 g owner-confirmed weight, pairings, suggested uses, ingredient labels, nutrition, allergens and any recorded physical observations. No Hot Chili facts are copied to other products. Current live records do not contain verified sensory measurements, so the flavor area explicitly reports that absence instead of inventing the reference's sensory badges.

Nutrition preserves per-field source/status labels. Repeated identical statuses are summarized once visually while remaining available on every row to assistive technology. Source notes and original nutrition bases remain expandable. Focused checks preserve the 35 g Barbecue source, Amba's conflicting ingredient labels and precautionary mustard evidence, Mustard energy review, Mayonnaise's unknown protein, and illustrative demo estimates. Browser-only fixtures check supplied measured pH, color, sensory ratings, texture and price without database writes. Missing information and unverified allergens remain explicit.

## Files

Existing application files changed:

- `client/src/pages/ProductDetailsPage.tsx`
- `client/src/locales/en/translation.json` — adds only `catalog.details`
- `client/src/locales/ar/translation.json` — same keys
- `client/src/locales/tr/translation.json` — same keys

New application files:

- `client/src/features/products/details/ProductDetailAdapter.tsx`
- `client/src/features/products/details/ProductDetailVisual.tsx`
- `client/src/features/products/details/useProductDetailData.tsx`
- `client/src/features/products/details/product-detail.css`
- Nine exact kit copies in `client/public/assets/product-details/ingredients/`: chili_flakes, paprika, fresh_garlic, olive_oil, dried_oregano, black_pepper, honey, vinegar and lemon_juice WebPs. Existing ingredient/bottle assets are untouched.

New focused test: `tests/product-details-polish.spec.ts`. Documentation includes this report, asset/protection/runtime/live-browser JSON evidence, screenshots and implementation-state entries in AGENTS.md and PROJECT_CONTEXT.md.

## Executed verification

- Root `npm run typecheck`, `npm run lint` and `npm run build`: passed, lint without warnings.
- `npx playwright test tests/product-details-polish.spec.ts tests/nutrition.spec.ts --grep 'ten original|provenance, conflicting|missing data, explicit|product details show supplied' --workers=1`: **6 passed in 3.1 minutes**. The three language cases each cover all ten products, 1440/390 px layouts, own title/image/data, exact Lab destination and selected bottle, and return navigation. The remaining cases cover existing nutrition provenance, measured/unknown data, conflicts, fallback and unknown routes. Provider calls are isolated; no genuine AI generation is needed.
- Separate actual-site Chromium check with the live MongoDB catalog: **10/10** original bottle/detail/Lab selections passed, zero page errors and zero mutation requests. Final desktop/mobile captures use the actual API. See [live-browser evidence](PRODUCT_DETAIL_LIVE_BROWSER.json).
- Direct and proxied health/readiness/catalog: HTTP 200; exact health contract and ten MongoDB products. Catalog before/after identical. See [runtime evidence](PRODUCT_DETAIL_RUNTIME.json).
- [Protection audit](PRODUCT_DETAIL_PROTECTION.json): 345 pre-existing protected application/assets/environment files checked, 341 identical; only the four intended existing application files above changed. Backend, engines/contracts, secrets, original artwork, Lab/assistant, Products listing, other pages, shared styles and prior product components are unchanged.
- [Asset manifest](PRODUCT_DETAIL_ASSETS.json): nine kit copies byte-identical; alpha validation confirms transparent and opaque pixels. No asset generation, dependency install, database write, email, Gemini generation, model/configuration change or deployment occurred.

Both development services remain running on 5173/5000. No unrelated full test suite was run. Unknown product data remains unavailable rather than fabricated.
