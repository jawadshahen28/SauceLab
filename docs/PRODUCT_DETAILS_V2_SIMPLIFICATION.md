# V2-004.1 Product Details visual simplification

[Open the local page](http://localhost:5173/products/hot-chili) · [Original V2 implementation record](PRODUCT_DETAILS_V2.md)

Each of the ten detail pages shows one original catalog bottle centered over the bare stone. The burgundy wave, photographic shading, shadow and printed package artwork remain. The hero has a centered 1440 px maximum width, with 55% for information and 45% for presentation. The bottle moves above the copy on mobile. The About panel gives 30% to the facts, a 4% gap and the remaining width to the description, stacking on mobile.

## Local screenshots

The 40 individual screenshots use the existing seed catalog and a simulated signed-in user in Chromium. The screen sizes are 1920 × 1080, 1440 × 900, 1366 × 768 and 390 × 844. The additional Arabic and Turkish mobile captures show the full page. Screenshots are local and ignored by Git.

| Product | Large desktop | Desktop | Laptop | Mobile |
| --- | --- | --- | --- | --- |
| All ten at a glance | [1920 px](screenshots/details-v2-004-1/all-1920.png) | [1440 px](screenshots/details-v2-004-1/all-1440.png) | [1366 px](screenshots/details-v2-004-1/all-1366.png) | [390 px](screenshots/details-v2-004-1/all-390.png) |
| Mexicano Flavor | [1920 px](screenshots/details-v2-004-1/mexicano-1920.png) | [1440 px](screenshots/details-v2-004-1/mexicano-1440.png) | [1366 px](screenshots/details-v2-004-1/mexicano-1366.png) | [390 px](screenshots/details-v2-004-1/mexicano-390.png) |
| Original Barbecue Sauce | [1920 px](screenshots/details-v2-004-1/barbecue-1920.png) | [1440 px](screenshots/details-v2-004-1/barbecue-1440.png) | [1366 px](screenshots/details-v2-004-1/barbecue-1366.png) | [390 px](screenshots/details-v2-004-1/barbecue-390.png) |
| Hot Chili Sauce | [1920 px](screenshots/details-v2-004-1/hot-chili-1920.png) | [1440 px](screenshots/details-v2-004-1/hot-chili-1440.png) | [1366 px](screenshots/details-v2-004-1/hot-chili-1366.png) | [390 px](screenshots/details-v2-004-1/hot-chili-390.png) |
| Hot Ketchup | [1920 px](screenshots/details-v2-004-1/hot-ketchup-1920.png) | [1440 px](screenshots/details-v2-004-1/hot-ketchup-1440.png) | [1366 px](screenshots/details-v2-004-1/hot-ketchup-1366.png) | [390 px](screenshots/details-v2-004-1/hot-ketchup-390.png) |
| Regular Ketchup | [1920 px](screenshots/details-v2-004-1/ketchup-1920.png) | [1440 px](screenshots/details-v2-004-1/ketchup-1440.png) | [1366 px](screenshots/details-v2-004-1/ketchup-1366.png) | [390 px](screenshots/details-v2-004-1/ketchup-390.png) |
| Amba Sauce | [1920 px](screenshots/details-v2-004-1/amba-1920.png) | [1440 px](screenshots/details-v2-004-1/amba-1440.png) | [1366 px](screenshots/details-v2-004-1/amba-1366.png) | [390 px](screenshots/details-v2-004-1/amba-390.png) |
| Yellow Mustard | [1920 px](screenshots/details-v2-004-1/mustard-1920.png) | [1440 px](screenshots/details-v2-004-1/mustard-1440.png) | [1366 px](screenshots/details-v2-004-1/mustard-1366.png) | [390 px](screenshots/details-v2-004-1/mustard-390.png) |
| Thousand Island Dressing | [1920 px](screenshots/details-v2-004-1/thousand-island-1920.png) | [1440 px](screenshots/details-v2-004-1/thousand-island-1440.png) | [1366 px](screenshots/details-v2-004-1/thousand-island-1366.png) | [390 px](screenshots/details-v2-004-1/thousand-island-390.png) |
| Sweet Chili Sauce | [1920 px](screenshots/details-v2-004-1/sweet-chili-1920.png) | [1440 px](screenshots/details-v2-004-1/sweet-chili-1440.png) | [1366 px](screenshots/details-v2-004-1/sweet-chili-1366.png) | [390 px](screenshots/details-v2-004-1/sweet-chili-390.png) |
| Real Mayonnaise | [1920 px](screenshots/details-v2-004-1/mayonnaise-1920.png) | [1440 px](screenshots/details-v2-004-1/mayonnaise-1440.png) | [1366 px](screenshots/details-v2-004-1/mayonnaise-1366.png) | [390 px](screenshots/details-v2-004-1/mayonnaise-390.png) |
| Hot Chili Sauce in Arabic | [1920 px](screenshots/details-v2-004-1/signed-ar-1920.png) | [1440 px](screenshots/details-v2-004-1/signed-ar-1440.png) | [1366 px](screenshots/details-v2-004-1/signed-ar-1366.png) | [390 px](screenshots/details-v2-004-1/signed-ar-390.png) |
| Hot Chili Sauce in Turkish | [1920 px](screenshots/details-v2-004-1/signed-tr-1920.png) | [1440 px](screenshots/details-v2-004-1/signed-tr-1440.png) | [1366 px](screenshots/details-v2-004-1/signed-tr-1366.png) | [390 px](screenshots/details-v2-004-1/signed-tr-390.png) |

## Scope

- `client/src/features/products/details/ProductDetailAdapter.tsx` removes the serving photo map, illustration props, decorative bowl and styling note. The existing catalog data and serving suggestions remain.
- `client/src/features/products/details/ProductDetailVisual.tsx` removes the gallery component, selection state, thumbnail buttons, gallery navigation and food imagery. Pairings retain their text with a neutral utensil icon. Related Products keeps its own working controls and original bottles.
- `client/src/features/products/details/product-detail.css` replaces the gallery layout with two columns. The stone's background window spans only 50–100% horizontally and 17–37% vertically within the unchanged sprite. Its container includes clearance for the pedestal above the tabs. The article explicitly sets the approved palette's ink color to keep text legible from the initial render.
- `tests/details-v2.spec.ts` checks the single image, sprite crop, two occupied layout columns, bottle height, centering, panel clearance and catalog artwork. `tests/product-details-polish.spec.ts` saves the new full-page evidence separately from V2-004.
- `AGENTS.md` and `docs/PROJECT_CONTEXT.md` summarize the current design. The prior V2-004 report remains historical.

A pre-edit hash comparison covered 401 files outside the three edited application files in `client/src`, `client/public`, `shared/src` and `server/src`. These included all product photos, the stone sprite, wave, translations, navigation, footer and catalog. No protected file changed. No push or deployment.

## Checks

- Root typecheck, zero-warning lint and the production build passed. The 12 distinct Chromium cases comprised five presentation, navigation and fallback cases and seven product, nutrition and catalog cases. For each of the ten products in EN, AR and TR, Use in Lab selected the correct ID with zero grams in the bowl. Returning to Products, all four tabs, label conflicts, nutrition sources, original values and missing data were also covered.
- Screenshot review led to two corrections. The article now sets the foreground color directly, and the mobile wave ends above long titles. Both the API on port 5000 and Vite's proxy on 5173 returned the expected health response.

- In the 40 product captures, the hero contains a single catalog image and no gallery controls. The browser checks compared the exact URL to the catalog, checked natural proportions and measured the visible bottle with transparent margins excluded. The desktop heights were within 400–470 px. No overlaps with the copy or tabs, empty columns, or horizontal viewport overflow were detected.
- Additional English, Arabic and Turkish checks cover the four requested widths plus 768 px and 320 px, including keyboard tab selection, RTL, related navigation, catalog return and a retry after a simulated service failure.
- The development API reports MongoDB as unconfigured. The live page uses its existing bundled catalog and visible retry notice. The success-state captures use Playwright fixtures. No database or authentication configuration was changed.
