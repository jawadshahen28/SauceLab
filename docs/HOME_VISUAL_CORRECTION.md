# Home visual correction — December 9, 2026

The supplied transparent grouped bottles, bowl/pedestal and bottle/vegetable promotion are actual local image assets in the running Home page. The original warm kitchen, golden/brown lighting, orange headline, emerald effects, navigation, three feature cards and Türkiye sunset panel are preserved.

## Changes and boundaries

- `client/src/pages/HomePage.tsx`: Home-only hero component, single lower promotional image and removal of the duplicate Progress Collection. Existing journey, audience and final CTA remain.
- `client/src/features/home/HomeHeroComposition.tsx`: new Home-only artwork component. The shared `ProductComposition` used by About and Products is unchanged.
- `client/src/styles/index.css`: Home composition scale, natural proportions, overlap and restrained contact shadow; old Home masks, individual-bottle overrides, crop styles and vertical bowl compression removed. Bowl canvas width is approximately 29% larger at 1440 px; its restored natural height makes its visible area substantially larger. Scale is adjusted responsively to keep the pedestal visible.
- `client/public/assets/home/home-hero-bottles.webp`, `home-hero-bowl.webp`, `home-promo-bottles.webp`: direct conversions of the three supplied images; see [source mapping](ASSETS.md) and [alpha audit](HOME_ASSET_MANIFEST.json).
- `assets-source/home-correction/`: unchanged supplied PNG originals. No authentic product or logo file is overwritten.
- `scripts/prepare_home_assets.mjs`: reproducible conversion and alpha verification with installed Chromium, without new dependencies or paid services.
- `tests/foundation.spec.ts`, `tests/catalog-api.spec.ts`: existing checks updated for the intentional removal of Home's collection and use of supplied artwork. Product-detail navigation coverage moves to the functional Products catalog.
- `AGENTS.md`, `docs/PROJECT_CONTEXT.md`, `docs/ASSETS.md`, this report and `docs/HOME_ASSET_MANIFEST.json`: current state and evidence.

No backend, database, authentication, Brevo, environment, product-data, Lab, pouring, mixing, flavor-engine, API, LAN or other-page implementation was edited. Generated packaging text, weights and symbols are not product facts. No image generation, public deployment or Prompt 010 work occurred.

## Visual review

Source PNGs were composited on a neutral background to inspect clean edges and actual transparency. WebP conversions preserve every source alpha value. The hero uses the supplied bottle group behind the complete bowl/pedestal, with no vertical scaling, artificial platforms or masks. The lower panel uses the complete supplied food/bottle composition without extracting rectangles. Old broken tomato/chili/peppercorn crops are absent from Home.

The actual running page was captured and visually reviewed against the supplied approved reference at all requested sizes. The supplied artwork is loaded, food edges are clean, the complete pedestal is visible, the images retain their proportions, and the old broken decorations are absent. The approved background/colors and lower text/CTA/Türkiye panel remain. Separate hero vegetables are intentionally omitted as described below.

- [1440 × 810](../test-results/home-correction-1440x810.png)
- [1366 × 768](../test-results/home-correction-1366x768.png)
- [1920 × 1080](../test-results/home-correction-1920x1080.png)
- [390 × 844 mobile viewport](../test-results/home-correction-390x844.png)
- [390 px mobile, complete Home composition and promotional panels](../test-results/home-correction-mobile-content.png)

## Remaining visual limits

Separate hero vegetables are omitted because no intact isolated cutouts are supplied. Needed: whole and sliced tomatoes for the left, fresh basil and red chili peppers for the right, and a few small spices/peppercorns at pedestal level, with transparent backgrounds, matching perspective and warm light. Basil on the supplied bowl and the complete lower-panel food arrangement remain.

The supplied bowl is deeper and the bottle group more tightly overlapped than the original reference. Their actual proportions are preserved; the front bowl naturally obscures part of the labels. Source lighting and the baked-in pedestal glow are retained. Generated labels remain decorative and differ from authentic packaging.

Homepage: http://localhost:5173/. Both development services remain on 5173 and 5000.

## Final verification

- Root `npm run typecheck`: passed, including shared/client/server and tool/test TypeScript.
- Root `npm run lint`: passed with zero warnings.
- Root `npm run build`: shared, client and server production builds passed on the final source.
- Final focused Chromium command: **9/9 passed in 1.3 minutes**, one worker. Selected checks cover supplied artwork/proportions and all four requested screenshot sizes, EN/AR/TR persistence and RTL, responsive widths 1440/1280/768/390/320, translation-key alignment, mobile keyboard navigation, all desktop navigation/Home CTA/feature links, all ten product-detail destinations, and the existing catalog fallback/recovery fixture. The 71-case suite was not run.
- Final frontend, direct health, proxied health, readiness and proxied products returned 200. Both health responses retain exactly `{ "status": "ok", "service": "SauceLab API" }`; readiness is connected and the catalog returns ten unique products. See `test-results/home-correction-services.json`.
- All three final WebP conversions have zero changed alpha values relative to their supplied PNGs. The original files remain preserved; no new generation or asset replacement outside Home occurred.

Earlier focused attempts were not clean: immediate resize assertions ran before responsive layout settled, a build restart caused a temporary catalog fallback, and the moved product navigation assertion read the lazy catalog before mounting. Checks now wait for actual layout/catalog readiness. Initial image typing and asset-script lint errors were corrected. Earlier mixed runs were 5/6, 5/6, 6/7 and 2/3; they are superseded by the complete final 9/9 run, not reported as clean passes. No production rate limits or backend behavior were changed to pass these checks.

Final command:

```sh
npx playwright test tests/foundation.spec.ts tests/catalog-api.spec.ts --grep 'homepage correction|home, clean public|complete images and responsive|all translation|all desktop navigation|mobile menu keyboard|unavailable Product API is clearly' --output=test-results/home-correction-final
```

## Owner-approved final refinements — December 9 follow-up

The approved design received only the requested image size/position refinements:

- Hero bowl/pedestal width and height are 80% of the approved baseline.
- Hero bottle group width and height are 110% of the baseline. Image-stage height increases by the same amount to preserve the shared countertop baseline without clipping caps or bases.
- Desktop hero composition shifts 6% of its own width inward, mirrored for RTL. Mobile remains centered. No image is mirrored.
- Lower promotional composition is approximately 115% of the baseline (measured 114–116% across the six checked widths). Minimal image clearance increases its desktop/tablet panel height; mobile panel height and all text/button styles are retained.
- No image files, background, colors, navigation, card styles, typography, button styles, other-page implementation or backend functionality changed. Source transparency, proportions, lighting and shadows remain intact.

Implementation changes: `client/src/styles/index.css`. The existing focused test in `tests/foundation.spec.ts` now checks that the promotion starts within the desktop viewport, allowing the extra clearance needed by the approved larger imagery. State documentation is updated in `AGENTS.md` and `docs/PROJECT_CONTEXT.md`.

Focused checks, without a full suite:

- Twelve live browser layouts: EN at 1440/1366/1920/768/390/320 px; AR/RTL and TR at 1440/390/320 px. No horizontal overflow; image sources unchanged; measured scaling preserves the original aspect ratios. Measurements: `test-results/home-refinement-before.json` and `test-results/home-refinement-results.json`.
- Rendered desktop and mobile captures visually inspected, including Arabic RTL and Turkish mobile. Screenshots: [1440 × 810](../test-results/home-refined-en-1440x810.png), [1366 × 768](../test-results/home-refined-en-1366x768.png), [1920 × 1080](../test-results/home-refined-en-1920x1080.png), [390 px complete mobile composition](../test-results/home-refined-en-390-content.png), [Arabic desktop](../test-results/home-refined-ar-1440x810.png), [Arabic mobile](../test-results/home-refined-ar-390-content.png), [Turkish mobile](../test-results/home-refined-tr-390-content.png).
- `npx playwright test tests/foundation.spec.ts --grep 'homepage correction' --output=test-results/home-refinement-focus`: **1/1 passed in 11.6 seconds**. No full suite, new compilation cycle or backend changes were needed for this CSS refinement.
- Final frontend, API health and proxied health return 200; both development servers remain running. See `test-results/home-refinement-services.json`.

## High-fidelity reference polish — latest December 9 follow-up

The current and approved reference images were compared directly before editing. This pass addresses the wider bowl emphasis, tighter hero balance and stronger text/CTA hierarchy without changing the existing photographic assets, warm cinematic background, colors, Progress branding, navigation, general structure or other pages.

The only implementation file changed is `client/src/styles/index.css`, using Home-specific selectors:

- Complete bowl/pedestal photograph scaled uniformly by 12%, retaining the natural 2:1 canvas ratio and its original perspective. Its shadow is slightly stronger and softer to improve contact depth. The bowl and illuminated marble pedestal are one photograph: independent 12%/15% geometric scaling would distort the source, so the supplied perspective is preserved and the full green-lit base remains visible.
- Whole desktop composition shifted an additional 4vw inward from the previous placement; RTL uses the opposite physical translation, without mirroring image labels. Mobile stays centered. Bottle scale and countertop alignment are retained.
- Headline size increased about 10%, paragraph about 12.5% with more line spacing, and hero CTA dimensions/type/icons about 15%. Orange italic emphasis and curved underline remain. English stays on one line at suitable desktop widths; longer Turkish text wraps naturally. Mobile CTAs stack as full-width pills for readability.
- Three existing cards retain their layout and destinations, with stronger titles, readable descriptions, larger icons, subtle amber/emerald edging and circular arrow controls.
- Existing product/Türkiye promotion retains its assets and split structure. Heavier headings, clearer descriptions, a more prominent CTA, restrained product inset and centered Türkiye copy improve the hierarchy while keeping the panel compact. Mobile text receives the same readability treatment.

`AGENTS.md` and `docs/PROJECT_CONTEXT.md` are updated to reflect this pass. No backend, database, authentication, verification, Lab, simulation, analysis, environment or LAN implementation changed. No image was generated, extracted, cropped or replaced; vegetables were not worked on.

### Focused evidence

`test-results/home-polish-baseline.json` records pre-change image SHA-256 hashes and hero bounds/type sizes. The browser check confirms those same six served image files (hero bottles, bowl, promotion, kitchen, sunset and logo) are byte-identical after the CSS changes.

Twenty-one actual browser layouts cover EN/AR/TR at 1440, 1366, 1920, 1024, 768, 390 and 320 px. Checks verify correct language/direction, no horizontal overflow, the English desktop headline on one line, natural image ratios, three cards, and unchanged Home CTA destinations. Measurements are in `test-results/home-polish-layouts.json`. Screenshots are visually inspected against the supplied reference, including Arabic RTL and Turkish mobile/desktop.

Final reviewed captures:

- [1440 × 810](../test-results/home-polish-en-1440x810.png)
- [1366 × 768](../test-results/home-polish-en-1366x768.png)
- [1920 × 1080](../test-results/home-polish-en-1920x1080.png)
- [390 px mobile viewport](../test-results/home-polish-en-390x844.png) and [complete mobile Home composition](../test-results/home-polish-en-390-content.png)
- [Arabic RTL desktop](../test-results/home-polish-ar-1440x810.png), [Arabic mobile](../test-results/home-polish-ar-390-content.png), [Turkish desktop](../test-results/home-polish-tr-1440x810.png), [Turkish mobile](../test-results/home-polish-tr-390-content.png)

Final results:

- Root `npm run typecheck`, zero-warning `npm run lint`, and `npm run build` passed.
- Final selected Home Chromium run: **3/3 passed in 38.1 seconds** (`homepage correction`, persistent languages/direction, mobile menu keyboard/navigation). The full suite was not run.
- First focused run was 2/3: its image-containment assertion compared separate browser frames during viewport resize. `tests/foundation.spec.ts` now waits for responsive frames and reads both image/panel bounds atomically with the same containment requirement. The final selected run above passed after that verification-only fix. Tool/test TypeScript and focused ESLint passed afterward as well.
- Twenty-one localized responsive layout checks passed; source image hashes and natural ratios are unchanged. Early captures during the shared compilation restart contained an existing loading/fallback notice; final requested captures were retaken after actual catalog readiness, without suppressing UI notices or changing backend behavior.
- Final frontend, direct health, proxied health and readiness return 200. Both development services remain running on 5173/5000. Evidence: `test-results/home-polish-services.json`.

No other page or future prompt was started. Remaining source limitation: the integrated bowl/pedestal has a deeper photographed perspective than the reference; it remains intact and undistorted, with some natural label overlap behind it.
