# Prompt 016.1 — final Home visual polish

Completed December 14, 2026. This work is limited to Home presentation, Home copy, focused browser checks, and project documentation.

The hero bowl/pedestal image is no longer rendered. The separate approved three-bottle image, its dimensions and position, kitchen background, navigation, hero copy/actions, feature cards, Progress promotion and Istanbul promotion retain their existing implementation. No bottle artwork was edited. The existing grouped bottle asset already includes grounding; no replacement platform or extra hero decoration was added. The Interactive Lab bowl is unchanged.

The lower page now uses warm charcoal surfaces, restrained emerald/amber lighting, gold outlines/icons, four illustrated steps, two photographic audience cards, a compact cinematic Lab CTA, and a Home-only footer treatment. Desktop steps use four columns, tablet two, and mobile compact stacked cards. Arabic follows RTL order without mirroring product lettering or photographs. Existing routes and buttons are retained. Copy now describes the implemented assistant, user-priced costs, Restaurant scaling and account-based saving without claiming tested recipes or scientific accuracy. Legal/branding disclosures remain intact.

## Modified files

- `client/src/pages/HomePage.tsx`: lower-page structure, decorative step artwork, audience photos and CTA styles.
- `client/src/features/home/HomeHeroComposition.tsx`: remove only the bowl image.
- `client/src/features/home/home-polish.css` (new): Home-scoped lower-page and footer rules; shared footer component and `styles/index.css` are unchanged.
- `client/src/locales/{en,ar,tr}/translation.json`: lower Home descriptions only; translation keys remain aligned.
- `tests/home-polish.spec.ts` (new): responsive/RTL/image/text-fit, route, language and footer-isolation checks.
- `tests/foundation.spec.ts`: expect the removed hero bowl to be absent; replace the obsolete Real Experiments “Coming Soon” expectation with the implemented page selector.
- `AGENTS.md`, `docs/PROJECT_CONTEXT.md`, this report and `docs/screenshots/home-polish/` evidence.

No dependencies, source photos, public assets, routes, shared footer markup, backend, engine, authentication or environment files were modified. No database write, email, Gemini request, paid service or deployment occurred.

## Local assets

Reused `/assets/home/home-hero-bottles.webp` for the first step, `/assets/backgrounds/kitchen.webp` for the restaurant card, `/assets/my-lab/generic-sauce.webp` for the final step and food-lover card, the existing cinematic kitchen for the CTA, and local paprika/pepper cutouts at its edges. The whisk is a small decorative inline SVG; AI artwork uses the existing Lucide dependency. These are illustrative visuals, not evidence of experiments. A small pizza-sauce thumbnail was tried, visually rejected at desktop scale and replaced with the higher-resolution generic sauce image. No new branded imagery was generated.

## Screenshots and visual review

Before and final after captures are in [screenshots/home-polish](screenshots/home-polish/). Naming:

- `{before,after}-{en,ar,tr}-{1920,1440,1366,768,390}-full.png`: 30 complete-page screenshots.
- `{before,after}-{en,ar,tr}-{1440,390}-{upper,steps,audience,cta,footer}.png`: 60 section screenshots.

Representative final captures: [English desktop](screenshots/home-polish/after-en-1440-full.png), [Arabic mobile](screenshots/home-polish/after-ar-390-full.png), [Turkish tablet](screenshots/home-polish/after-tr-768-full.png), [audience cards](screenshots/home-polish/after-en-1440-audience.png). Original captures include [approved upper screen before removal](screenshots/home-polish/before-en-1440-upper.png).

Actual running pages were inspected through Chromium, not only compiled checks. Desktop, mobile Arabic, Turkish tablet, upper-screen before/after and photographic audience captures were visually reviewed. All 15 final capture layouts reported no horizontal overflow. The new focused tests also check lower text containment, card row counts/RTL order, image decoding, persisted language, Lab navigation and the original shared footer color after leaving Home.

## Upper-screen preservation evidence

Before editing, full/section screenshots and an additional bowl-hidden upper baseline were captured. After editing, identical selectors were measured at all 15 language/width combinations. Hero, bottle, feature-card and promotional-panel x/width/height and y relative to the first-screen origin had **zero differences** (tolerance 0.01 CSS px). Both the shared stylesheet and all public image files hash-match the baseline.

Initial raw pixel comparisons were affected by live catalog loading/offline notices above Home, including changes to the screenshot's raster origin; they are not claimed as zero-difference comparisons. A separate controlled comparison used a deterministic catalog response and compared the upper screen with the new Home stylesheet enabled versus disabled in the same page. Eleven layouts had zero changed pixels; four differed by exactly one image-width row at the boundary to the redesigned lower section (390/768 pixels). The preserved geometry, stylesheet scope and before/after visual review establish upper-screen preservation without claiming that every uncontrolled screenshot is byte-identical. Machine results are retained in ignored `.cache/home-polish/`.

A SHA-256 audit of 317 pre-existing client-source/public-asset/backend-source/shared-source/environment files found only the five authorized existing application files changed (two Home TSX files and three translations); **312 files matched**. New stylesheet, tests, documentation and captures are additional files, not replacements of user work. Repository contents were already untracked at task start; no reset, cleanup, commit or push was performed.

## Executed verification and limits

- Root `npm run typecheck`, `npm run lint` (zero warnings), and `npm run build`: passed.
- Final focused Chromium command: `npx playwright test tests/home-polish.spec.ts tests/foundation.spec.ts --grep 'Home polish|Home translation|homepage correction|home, clean public' --workers=1`: **6 passed, 56.7 seconds**.
- New Home tests use read-only catalog/guest-session fixtures for deterministic presentation checks. The two selected existing Home checks use the running application. Real API probes independently confirmed frontend 200, direct/proxied health 200 with exact `{ "status": "ok", "service": "SauceLab API" }`, readiness 200 and catalog 200 with ten MongoDB products.
- Both original development services remain running on 5173/5000. The existing tunnel and its configuration were not changed.

Earlier attempts are not counted as clean runs. The first typecheck caught missing HTMLImageElement narrowing in a new test and was corrected. Initial resize checks sampled before reflow; two animation frames and polling now synchronize measurement. One later footer assertion sampled the old Home while the lazy Lab route was still loading; it now waits for Home unmount and the actual Lab bowl. An extra broad historical navigation run exposed an obsolete Real Experiments placeholder assertion (corrected) and then timed out awaiting guest My Lab authentication redirect under concurrent checks. Authentication was not changed; that broader cross-feature check is not claimed as passing. The final six focused Home checks passed. No complete unrelated suite was run.

Some live captures include the existing localized catalog fallback notice during transient loading; final readiness and catalog probes succeeded. Existing culinary imagery is reused as illustration, and no new food photography was commissioned. No subsequent prompt was started.
