# Products V2-002 integration

Implemented in SauceLab-V2 on the existing `feature/light-mode` branch. The complete supplied prompt, README, controlled React component, stylesheet, approved reference, bottle audit and original camera photos were inspected. Home remains the approved V2 design.

## Files changed in this task

- `client/src/pages/ProductsPage.tsx`: adapts the existing catalog route to the kit presentation while retaining URL-backed search/category state, existing cards/actions, status, reset, serving suggestions, supporting ingredients and closing feature strip.
- `client/src/features/products/ProductsV2.tsx`: typed presentation adapted from the supplied controlled component. Real translated DOM hero, three stable-ID canonical bottle layers, independent food garnish and content slot. It does not own API/catalog state.
- `client/src/features/products/products-v2.css`: kit-derived ivory/burgundy/gold hero and ribbon, four-column cards, capsule filters/buttons, tablet/mobile layout, supporting sections and route-only header/footer appearance. Native focus and reduced-motion behavior are retained. Existing dark Products background/pseudo-element rules are overridden only on this route.
- `client/src/layouts/AppLayout.tsx`: adds `products-v2-shell` for the exact Products route so shared navigation/footer can adopt the new appearance there. Home retains its existing class and behavior; Product Details and all other routes receive no new class.
- `client/public/assets/products-v2/decor/hero-garnish.webp` and `red-chilies.webp`: byte-identical copies of supplied food-only artwork. They are decorative and make no ingredient claim.
- `tests/products-v2.spec.ts`: browser coverage for languages/viewports, artwork/transparency, sizing, containment, toolbar geometry, all ten detail/Lab handoffs, offline retry and Home screenshot isolation.
- `AGENTS.md`, `docs/PROJECT_CONTEXT.md`, this report: actual state and evidence.

Earlier uncommitted Home work was preserved. No canonical bottle, Home page/style, Product Details, Lab, AI, engine, authentication, backend/API, environment file, database record or deployment configuration was changed. No dependency installation or image generation occurred. The shared header/footer component source remains unchanged; the existing real Progress logo, wordmark, language and account controls are reused. No fictional garlic sauce, prices, ratings, sales badges, favorites or eleventh product was introduced. Existing product order is preserved, including during filtering, rather than forcing the reference's conceptual four-product row.

## Ten bottle sources

All ten canonical images were visually compared side-by-side with the kit's exact original camera photographs and with its bottle audit. The canonical sources are transparent, correctly mapped and cleaner than the supplied fallback masks, so no fallback bottle was imported and no image pixels were altered. Their original label/cap colors and perspectives remain. [Contact sheet: canonical versus original](screenshots/products-v2/canonical-original-audit.png).

Every source below is under `client/public/assets/products-redesign/bottles/`:

| Stable catalog ID | Product | Unchanged canonical file |
|---|---|---|
| mexicano | Mexicano Flavor | mexicano.webp |
| barbecue | Original Barbecue Sauce | barbecue.webp — black cap |
| hot-chili | Hot Chili Sauce | hot-chili.webp |
| hot-ketchup | Hot Ketchup | hot-ketchup.webp — green cap |
| ketchup | Regular Ketchup | regular-ketchup.webp — red cap |
| amba | Amba Sauce | amba.webp |
| mustard | Yellow Mustard | yellow-mustard.webp |
| thousand-island | Thousand Island Dressing | thousand-island.webp |
| sweet-chili | Sweet Chili Sauce | sweet-chili.webp |
| mayonnaise | Real Mayonnaise | real-mayonnaise.webp |

The hero chooses Hot Chili, Thousand Island and Sweet Chili from the full catalog by ID, independently of search or filters. All twelve supporting-ingredient images remain exact existing assets.

## Screenshots and comparison

[Approved visual target](../products-v2-kit/reference/approved-user.webp). [Side-by-side browser capture](screenshots/products-v2/reference-side-by-side.png).

| View | Before | After |
|---|---|---|
| Arabic 1104×619 | [Before](screenshots/products-v2/before-ar-1104.png) | [Reference-sized after](screenshots/products-v2/reference-comparison-after.png) |
| Arabic 1440×900 | [Before](screenshots/products-v2/before-ar-1440.png) | [After](screenshots/products-v2/after-ar-1440.png) |
| English 1366×768 | [Before](screenshots/products-v2/before-en-1366.png) | [After](screenshots/products-v2/after-en-1366.png) |
| English 1920×1080 | [Before](screenshots/products-v2/before-en-1920.png) | [After](screenshots/products-v2/after-en-1920.png) |
| Turkish tablet 768×1024 | [Before](screenshots/products-v2/before-tr-768.png) | [After](screenshots/products-v2/after-tr-768.png) |
| Arabic mobile 390×844 | [Before](screenshots/products-v2/before-ar-390.png) | [After](screenshots/products-v2/after-ar-390.png) |

Additional matrix captures cover every language at 1104, 1440, 1366, 1920, 768, 390 and 320 px. Actual captures were opened and visually inspected, including reference-sized Arabic, English desktop, Turkish tablet and Arabic mobile. Desktop is four columns, tablet three, mobile two, and very narrow screens one. No horizontal overflow, clipped caps, mirrored labels or rectangular photo backgrounds are introduced. The Products palette also covers all supporting ingredient panels, feature strip and footer.

At 1104 px, the hero is approximately 195 px high, content gutters approximately 52 px, grid gaps 16 px, and the first row begins near y=322 versus reference y=318. Card photo presentations are about 150 px high. The navigation retains its real destinations and approved ivory capsule appearance, with a compact Products-only layout.

Remaining differences are deliberate or source-bound: all seven actual category options remain, the translated existing headline/description are longer than reference copy, existing serving suggestions and explicit details links add some card height, and established catalog order differs from the illustrative row. No fake stars/prices/favorite hearts/bestseller claims or 355 g text are copied. Authentic original cutouts have different photographic labels/perspectives than the concept; low-resolution decorative crops and CSS gradient ribbons are simpler than the photographic silk in the reference. This is a close functional reconstruction, not a screenshot-perfect claim.

## Home and protection checks

Home was captured before implementation and after visiting Products at the same Arabic 1440×900 viewport: [before](screenshots/products-v2/home-before.png), [after](screenshots/products-v2/home-after.png). Pixel comparison tolerates only a few single-channel rounding differences at rounded photographic borders; the count and maximum channel delta are recorded in [comparison JSON](screenshots/products-v2/home-pixel-comparison.json). Home source/geometry was not edited.

A SHA-256 audit of 113 baseline files found zero changes across Home source/styles, canonical artwork, shared header/footer source, Product Details, backend/shared source and existing environment files. [Audit result](screenshots/products-v2/protected-audit.json). The two copied garnish files match their supplied bytes. Main is untouched; no commit, merge, push, remote repository creation or Render operation was performed.

## Verification and actual attempts

- Final dedicated run: `npx playwright test tests/products-v2.spec.ts tests/products-feature-strip.spec.ts --output=test-results/products-v2-final` ? **8/8 passed** after final CSS refinements.
- Stable combined run: `npx playwright test tests/products-v2.spec.ts tests/catalog.spec.ts -g 'Products V2|search, all category|localized search'` ? **7/7 passed**. This supplies two additional existing search/localization cases. Total **10 distinct focused browser cases** passed across these runs.
- New matrix checks cover all three languages at seven widths (21 layouts), ten exact canonical source URLs with real image alpha, four/three/two/one columns, hero/text containment, toolbar separation, visible editorial notes, clearing and no horizontal overflow.
- All ten detail and Lab links were actually clicked, with exact detail headings and selected Lab product verified; no bowl mutation was requested.
- Offline 503/retry and continued ten-product browsing passed.
- Home raster comparison on the final run: **9 pixels differed by at most one RGB channel level**, all at a rounded photo border; Home source and layout remain unchanged.
- Root `npm run lint`: passed with zero warnings. Root typecheck and final production build results are appended below.
- `git diff --check`: passed. Protected-source audit: **113/113 unchanged**.

Intermediate issues were corrected and recorded honestly: a JSX wrapper closing tag was fixed; CSS intrinsic image sizing initially expanded the kit hero grid track; old dark Products pseudo-elements/style specificity needed explicit route-scoped overrides; translated tablet copy needed a taller tablet hero; and the legacy toolbar's tablet grid row initially overlapped search and status. The final assertions cover those layouts. One early all-details test used an obsolete details-page selector and was corrected to verify the actual heading. An early Home byte-for-byte PNG comparison found tiny border antialiasing differences; raster comparisons now limit both channel delta and number of affected pixels, rather than ignoring layout changes.

Two concurrent Playwright runs initially collided in the default trace-output folder. Subsequent verification ran serially with a separate output directory. One legacy catalog unit case also fails because it assumes every product's ingredients are null; the existing unchanged catalog now supplies ingredient data for Mexicano. That pre-existing data assertion is documented rather than changing protected catalog data to satisfy it. The actual existing search/category and language-switching browser regressions passed.

Browser fixtures intercept API requests and use existing seed products as test-only responses. Offline checks deliberately return 503 and verify the honest bundled-catalog notice and retry. No live database mutation, account write, email or Gemini request was used. Development services remain on their configured ports; exact final health results are recorded below. Local site: **http://localhost:5173/products**. Stop after V2-002.

Final completion: root `npm run typecheck`, zero-warning `npm run lint`, and `npm run build` all passed after the final application changes. Both direct API and Vite-proxied health returned HTTP 200 with exactly `{ "status": "ok", "service": "SauceLab API" }` after compilation settled. One earlier health probe during the watched build returned an empty response and was not counted as passing. Main remains at `2ad5435ecadb5bda128417d5530ffc21b4751a92`. Services remain running at 5173/5000; the API is credential-free and the live Products preview keeps its honest offline catalog notice. No original workspace access, push or Render deployment occurred.
