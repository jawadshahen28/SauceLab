# Prompt 013.1 — My Lab product compositions

December 12, 2026. Strictly decorative refinement of the header and Restaurant Lab bottle groups.

## Application changes

- `client/src/features/my-lab/MyLabVisual.tsx`: a shared decorative `ProductCluster` renders the existing Products-page originals at `/assets/sauces/hot-chili.webp`, `/assets/sauces/thousand-island.webp` and `/assets/sauces/sweet-chili.webp`, in that physical left-to-right order in every language. Only the two decorative markup blocks changed. The lower `.ml-platform` element was removed.
- `client/src/features/my-lab/my-lab.css`: removed the artificial marble/green-platform rule. Added styles scoped to the My Lab decorative stages and clusters: close spacing, common ground baseline, restrained contact shadows, warm lower ambient shading, and proportional mobile sizing. Existing section/stage dimensions are retained. No button selectors or styles were changed.

The header cluster is 270 px wide, with 190 px center and 180 px side image boxes on desktop. The lower cluster is 220 px wide, with 150 px center and 130 px side image boxes. Transparent source padding means visible bottle silhouettes are smaller than their image boxes. Both source aspect ratio and transparency remain intact. No image file was edited, cropped, generated, recolored or mirrored. The header group scales uniformly to 85% below the existing 780 px breakpoint. No vegetables were added.

The three original 800×1400 photos have matching vertical alpha bounds. Visible base drift is below 1 px in the captured layouts. The original labels and cap colors are retained, and the center bottle is slightly larger. There is no lower bowl, platform or separate product card.

## Verification

`tests/my-lab-product-polish.spec.ts` renders the running Vite application using intercepted synthetic Restaurant-account and recipe fixtures. All API requests are intercepted and non-GET requests are forbidden; these are visual-only fixtures, with no MongoDB write, email or Gemini request.

The matrix covers EN/AR/TR at 1366×768, 1440×810, 1920×1080, 768×1024 and 390×844. Before snapshots record all buttons' labels, accessible labels, disabled states, exact rectangles, color, background, border, padding, font and shadow. After snapshots compare them without tolerance. All 15 after cases passed. Checks also cover the approved source URLs/order, `object-fit: contain`, original aspect ratios, untransformed labels, base alignment, removed pedestal, no new horizontal overflow and no page errors. If the one-time before artifacts are absent, the reusable test still checks composition geometry and the documented overflow limit; it does not claim an original-control comparison without those artifacts.

The first before run passed 14 cases and exposed a pre-existing 47 px horizontal overflow in the Turkish 390 px profile heading. This comes from the existing long title/profile grid, outside the decorative compositions. It is recorded in the before screenshot and was deliberately left unchanged to respect this task's strict scope. All product groups fit the viewport, and the after page does not increase that overflow. No button or profile-layout workaround was applied.

The first root typecheck found the new test's button element needed an `HTMLButtonElement` type annotation. That test-only typing was corrected before the final verification. Final root typecheck, zero-warning lint and production builds passed. The final strengthened visual run passed 15/15 (1.2 minutes). All nondecorative component source matches the before snapshot exactly, and original CSS matches except the removed pedestal rule. Direct and proxied health probes returned the exact health JSON with status 200; the My Lab route returned 200. Both original development services remain available on 5173/5000.

A SHA-256 audit of application source, assets and present environment files found exactly two changed application files, listed above; 290 other files matched the before hashes. The page's existing handlers, navigation, cards, statistics, saved-recipe operations, auth, database, Lab, assistant, calculator, artwork and deterministic engines are unchanged. Documentation was updated in this file, `AGENTS.md` and `docs/PROJECT_CONTEXT.md`. No Prompt 014 work occurred.

## Before/after evidence

All screenshots are under `test-results/my-lab-0131/`. For each language (`en`, `ar`, `tr`) and width (`1366`, `1440`, `1920`, `768`, `390`), the files are:

- `before-{language}-{width}.png` and `after-{language}-{width}.png` — full page.
- `before-{language}-{width}-header.png` and `after-{language}-{width}-header.png` — header product detail.
- `before-{language}-{width}-restaurant.png` and `after-{language}-{width}-restaurant.png` — lower product detail.
- `controls-{language}-{width}.json` — unchanged-control baseline.
- `after-{language}-{width}-geometry.json` — source dimensions, alpha bounds and rendered geometry.

Quick review links:

- English desktop: [before](../test-results/my-lab-0131/before-en-1440.png), [after](../test-results/my-lab-0131/after-en-1440.png).
- Header: [before](../test-results/my-lab-0131/before-en-1440-header.png), [after](../test-results/my-lab-0131/after-en-1440-header.png).
- Restaurant products: [before](../test-results/my-lab-0131/before-en-1440-restaurant.png), [after](../test-results/my-lab-0131/after-en-1440-restaurant.png).
- Arabic desktop: [before](../test-results/my-lab-0131/before-ar-1440.png), [after](../test-results/my-lab-0131/after-ar-1440.png).
- Mobile: [before](../test-results/my-lab-0131/before-en-390.png), [after](../test-results/my-lab-0131/after-en-390.png).
- Tablet: [before](../test-results/my-lab-0131/before-en-768.png), [after](../test-results/my-lab-0131/after-en-768.png).

Focused check command: `npx playwright test tests/my-lab-product-polish.spec.ts --output .cache/my-lab-0131/playwright-output`. The separate Playwright output directory preserves the before/after screenshot evidence during subsequent runs.
