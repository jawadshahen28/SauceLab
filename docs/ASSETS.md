# Visual assets and authorization

## Approved supporting ingredient cutouts — December 14, 2026

Prompt 016.2 supplies twelve PNGs in root `saucelab_transparent_assets/`. Their unchanged originals are encoded to `client/public/assets/ingredients/*.webp` with original dimensions and exactly preserved alpha channels. The shared typed map in `client/src/features/lab/ingredientAssets.ts` covers Products, Lab shelf/selection/addition/list and recipe proposal previews; the Home spice decorations reuse the same assets. Old supporting-ingredient placeholders are no longer rendered, and the ten Progress bottle images are unchanged. See [TRANSPARENT_INGREDIENT_ASSETS.md](TRANSPARENT_INGREDIENT_ASSETS.md) and [INGREDIENT_ASSET_MANIFEST.json](INGREDIENT_ASSET_MANIFEST.json) for source mapping, reproducible conversion, hashes, screenshots and verification.

Prepared December 7, 2026. Progress branding/photos are owner-provided for the **local design preview only**. Public use requires approval. This task does not publish the website or imply endorsement, distribution rights, or an official partnership.

## Preserved originals and exports
All sources were copied unchanged from the named Downloads files. The brief used `.jpg` filenames, but the supplied photos are **HEIC**. The owner's mapping is retained. The owner states each package has a **380 g net weight**. No other product metadata has been inferred.

| Original under `assets-source/sauces/` | Product | Export under `client/public/assets/sauces/` |
|---|---|---|
| IMG_5896.HEIC | Mexicano Flavor | mexicano.webp |
| IMG_5900.HEIC | Original Barbecue Sauce | barbecue.webp |
| IMG_5901.HEIC | Hot Chili Sauce | hot-chili.webp |
| IMG_5904.HEIC | Hot Ketchup | hot-ketchup.webp |
| IMG_5908.HEIC | Regular Ketchup | ketchup.webp |
| IMG_5911.HEIC | Amba Sauce | amba.webp |
| IMG_5917.HEIC | Yellow Mustard | mustard.webp |
| IMG_5919.HEIC | Thousand Island Dressing | thousand-island.webp |
| IMG_5923.HEIC | Sweet Chili Sauce | sweet-chili.webp |
| IMG_5927.HEIC | Real Mayonnaise | mayonnaise.webp |

Full exports use **800 × 1400 transparent WebP canvases**, a consistent bottle height/baseline, and unchanged aspect ratios. Each has a `-320.webp` companion (320 × 560) for responsive cards. [ASSET_MANIFEST.json](ASSET_MANIFEST.json) records source hashes and full export sizes.

The original logo PDF is `assets-source/brand/10.pdf`. Poppler rendered the actual red Progress arch and chef hat; the transparent crop is `client/public/assets/logos/progress-logo.png`. The supplied logo differs from the reference's wordmark. It was not redrawn to resemble that reference.

## Local processing and review
`scripts/prepare_assets.py` uses libheif, Pillow, NumPy, and OpenCV. No paid/cloud removal service, generative reconstruction, or AI was used.

The initial color-only mask damaged green label details and was rejected. The final pipeline protects filled silhouettes, separates cap/neck/body regions, refines uncertain boundaries with GrabCut, and antialiases edges. Hot Ketchup's green cap has a separate protection mask. Original white lettering and green ingredient illustrations remain. Every export was inspected on dark and light backgrounds. Original photographic perspective and some reflected green light remain; aggressive global green removal would damage legitimate product details. Review the full-resolution assets again when implementing close-up pouring animations.

Optional reproduction (not required for running the app):

```sh
python -m pip install Pillow numpy opencv-python-headless
python scripts/prepare_assets.py --heif-convert /path/to/heif-convert --pdftoppm /path/to/pdftoppm
```

Use Python 3.12+, local libheif `heif-convert`, and Poppler `pdftoppm`. OpenCV 5.1.0.95 was used here. Intermediates/contact sheets live under ignored `.cache/assets/`. Originals are never overwritten; review regenerated exports before accepting them.

## Background photography
These are independent photographs, not crops of the reference. Both are served locally; the app makes no third-party image requests.

- `assets-source/backgrounds/kitchen.jpg` → `client/public/assets/backgrounds/kitchen.webp`: Muhammad Rahiman Abdulmanab, [Chef preparing food in a dimly lit kitchen](https://unsplash.com/photos/chef-preparing-food-in-a-dimly-lit-kitchen-sthiQQhmljg). Resized, softly blurred, converted to WebP; dark overlays are implemented in CSS.
- `assets-source/backgrounds/istanbul.jpg` → `client/public/assets/backgrounds/istanbul.webp`: Albert Canite, [New Mosque and Galata Bridge, Istanbul](https://unsplash.com/photos/new-mosque-and-galata-bridge-istanbul-bNTb21yhfAc). Resized and converted to WebP.

Both source pages identified these as free under the [Unsplash License](https://unsplash.com/license), checked December 7, 2026. The license permits free commercial/noncommercial use. Credits are retained here. This permission does not authorize Progress branding or imply endorsement by photographed people.

## Supplied homepage photography - corrected December 9, 2026
The warm cinematic kitchen (`cinematic-kitchen.webp`) and sunset (`istanbul-sunset.webp`) remain unchanged. Three newly supplied transparent PNG originals are preserved byte-for-byte under `assets-source/home-correction/`. Full-resolution WebP exports are used directly on Home:

| Source original (preserved PNG) | Local Home export | Use |
|---|---|---|
| home-hero-bottles.png | home-hero-bottles.webp | One grouped three-bottle image behind the bowl |
| home-hero-bowl.png | home-hero-bowl.webp | Complete bowl, basil and marble pedestal at natural proportions |
| home-promo-bottles.png | home-promo-bottles.webp | Complete lower composition with bottles, tomatoes, herbs and spices |

Exports live in `client/public/assets/home/`. Exact original Downloads filenames are recorded in [HOME_ASSET_MANIFEST.json](HOME_ASSET_MANIFEST.json). `scripts/prepare_home_assets.mjs` uses installed Chromium's canvas encoder at 0.97 WebP quality, with no resizing, cropping, masking, color adjustment or image generation. It checks source transparency and compares every decoded WebP alpha value against the original. All three conversions have zero alpha differences.

Generated packaging is decorative Home marketing only. Its lettering, weights, illustrations and symbols are not product evidence. Authentic catalog, details, About and Interactive Lab photography/data and the actual Progress logo remain unchanged. A separate Home component prevents promotional artwork from entering the existing shared catalog composition.

Old tomato, red-chili and peppercorn crops and the compressed bowl are no longer rendered or styled on Home. Legacy assets remain available to the unchanged shared composition on other pages. There are no new CSS platforms, SVG bowls, masks or extracted vegetable rectangles.

Supplied imagery remains local-preview-only pending public-use approval. The approved reference is implemented as functional components, never a webpage background. See [HOME_VISUAL_CORRECTION.md](HOME_VISUAL_CORRECTION.md).

## Missing assets and boundaries
- Clean standalone hero decorations are still needed: whole tomatoes with a sliced tomato on the left; fresh basil with red chili peppers on the right; a few isolated peppercorns/spices near the pedestal. Supply transparent PNG/WebP at matching countertop perspective and warm lighting, with intact edges and natural contact shadows. The lower panel already includes intact food within the supplied complete composition. `client/public/assets/ingredients/` is reserved for future assets.
- Public brand-use approval remains pending. No deployment was performed.
