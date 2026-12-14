# Prompt 016.2 — approved transparent ingredient assets

Completed December 14, 2026. All twelve owner-supplied PNGs in `saucelab_transparent_assets/` are now used as transparent WebP cutouts through one typed image map. Existing page designs, routes, controls, ingredient IDs/amounts/data and calculation behavior are preserved.

## Conversion

Run `node scripts/prepare_ingredient_assets.mjs` to reproduce the outputs in `client/public/assets/ingredients/`. Installed Chromium performs WebP encoding at quality 0.94; no new dependency or external image service is required.

All supplied canvases remain 1254 × 1254. No resize, stretch, background fill, masking or generative replacement is applied. The encoder decodes every output and compares its entire alpha channel with the corresponding source: **zero changed alpha values for all twelve assets**. Each has substantial fully transparent regions and partially transparent edges. The original PNGs remain byte-for-byte unchanged. Full-resolution conversion preserves the supplied transparent margins and any faint edge pixels rather than cutting them away.

Total size: **17,831,227 bytes PNG → 4,662,950 bytes WebP**, a **73.85% reduction**. RGB is compressed with the stated WebP quality; alpha is preserved exactly. [INGREDIENT_ASSET_MANIFEST.json](INGREDIENT_ASSET_MANIFEST.json) records source/output paths, dimensions, file sizes, SHA-256 hashes and transparency statistics.

| Existing name key | Approved image |
|---|---|
| paprika | paprika.webp |
| blackPepper | black_pepper.webp |
| garlicPowder | garlic_powder.webp |
| chiliFlakes | chili_flakes.webp |
| onionPowder | onion_powder.webp |
| oregano | dried_oregano.webp |
| honey | honey.webp |
| lemonJuice | lemon_juice.webp |
| vinegar | vinegar.webp |
| oliveOil | olive_oil.webp |
| freshGarlic | fresh_garlic.webp |
| water | water.webp |

`proposed-oregano` and all other existing IDs are unchanged; filenames do not redefine ingredient identity or nutrition.

## Integration and modified files

- New `client/src/features/lab/ingredientAssets.ts`: exhaustive `SupportingName` → URL map.
- `client/src/features/products/SupportingIngredients.tsx`: all twelve Products tiles use the approved map; missing-image placeholders are removed.
- `client/src/features/lab/IngredientVisual.tsx`: the common renderer now uses all twelve approved images. Its existing callers cover the shelf, supporting panels, selected label, central selected/animated ingredient, selected ingredient list, cost thumbnails and assistant recipe ingredient previews. Old supporting-ingredient SVG shapes are removed. The Progress bottle branch is preserved.
- `client/src/styles/catalog.css`: remove obsolete fallback-shape CSS only; existing tile sizes and design remain.
- `client/src/features/home/home-polish.css`: switch the two existing spice decorations to the same new paprika/pepper assets; no layout/style redesign.
- New `scripts/prepare_ingredient_assets.mjs`, twelve `client/public/assets/ingredients/*.webp` files and `tests/ingredient-assets.spec.ts`.
- Documentation: this report, `docs/ASSETS.md`, manifests/protection report, `docs/PROJECT_CONTEXT.md`, `AGENTS.md` and screenshot evidence.

All image contexts retain their existing aligned frames and `object-fit: contain`; the square canvases are not stretched to those frames. Images themselves have no background; the existing shelf cards/panels retain their approved surfaces. Old ingredient exports remain archived on disk to preserve user files, but **no application reference uses the old ingredient-image folders**. No original Progress bottle file was replaced.

## Visual evidence

[screenshots/ingredient-assets](screenshots/ingredient-assets/) contains before Products/Lab captures, a light/dark transparency contact sheet, EN/AR/TR Products and Lab captures at 1440 and 390 px, active paprika/water addition captures and a recipe proposal capture. Representative evidence:

- [Transparency on light and dark surfaces](screenshots/ingredient-assets/transparency-sheet.png)
- [All twelve Products tiles](screenshots/ingredient-assets/products-ingredients-en-1440.png)
- [English Lab spices](screenshots/ingredient-assets/lab-spices-en-1440.png)
- [Arabic mobile Lab extras](screenshots/ingredient-assets/lab-extras-ar-390.png)
- [Turkish mobile Products](screenshots/ingredient-assets/products-tr-390.png)
- [Actual ingredient during addition](screenshots/ingredient-assets/addition-paprika.png)
- [Water addition](screenshots/ingredient-assets/addition-water.png)
- [Recipe ingredient previews](screenshots/ingredient-assets/recipe-ingredients.png)

Actual running Products/Lab screens were captured and visually inspected, including desktop Products/Lab, Arabic mobile Lab, light/dark cutouts and active paprika addition. Transparent image edges, natural proportions, alignment, existing design and readable RTL/mobile layouts were confirmed. No image has a baked white/black/checkerboard rectangle.

## Executed verification

- Root `npm run typecheck`: passed.
- Root `npm run lint`: passed with zero warnings.
- Root `npm run build`: passed for shared/client/server.
- New localized Products/Lab tests: **3 passed**, covering EN/AR/TR at desktop/mobile, all twelve shelf selections, selected/central previews, exact image URLs, desktop additions/list thumbnails, image decoding, contain fit, transparent CSS backgrounds and no horizontal overflow/page errors.
- New mocked recipe proposal test: **passed**, showing all twelve approved ingredient thumbnails. The fixture is intercepted in Playwright; no real AI request occurs.
- New active animation test: **passed**, adding all twelve ingredients at 2 g each, validating actual image URLs, contain fit, transparent backgrounds, visible streams, exactly unchanged bowl bounds throughout, and a final 24 g total.
- Existing `tests/pouring.spec.ts` spice/honey/water regression: **passed**, including separate sauces, distinct flow types and exact 80.5 g arithmetic.

Six distinct browser checks therefore have passing coverage across the recorded runs. Initial new-suite run: 4 passed/1 failed because the animation test started at `/lab` with no selected ingredient. The test setup now explicitly selects the existing Barbecue product before sampling the stage. Focused follow-up command `npx playwright test tests/ingredient-assets.spec.ts tests/pouring.spec.ts --grep 'all twelve approved|spice, honey and liquid' --workers=1` passed **2/2 in 1.2 minutes**. No application behavior was weakened to satisfy this test. An initial typecheck identified missing `.js` extensions in new NodeNext test imports; corrected before the passing root check. Initial lint identified missing explicit Node Buffer/console imports in the new conversion script; corrected before the passing zero-warning run. No full unrelated browser suite was run.

Protection evidence: [INGREDIENT_ASSET_PROTECTION.json](INGREDIENT_ASSET_PROTECTION.json). A 343-entry snapshot taken after first conversion and before integration has **339 matching entries** and only four changed existing integration/style files. All source PNGs, existing public files (including ten approved Progress bottles), all shared/backend code, bowl/geometry/controllers and the actual environment match. The twelve generated outputs also match the initial conversion. New mapping/tests/script/docs are additions to the snapshot.

Final read-only runtime probes: frontend 200; direct/proxied health 200 with exact `{ "status": "ok", "service": "SauceLab API" }`; readiness 200; Products 200 with ten MongoDB products. Both original development services remain running on 5173/5000. No live database write, real email, Gemini request, environment change, paid service, deployment, remote push or subsequent prompt work occurred.
