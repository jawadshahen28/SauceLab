# Home hero bottle refinement — December 17, 2026

Only the approved Home hero product presentation changed. Work remains on `feature/light-mode` inside `C:\Users\Lenovo\Desktop\SauceLab-V2`. The earlier Home redesign was already present and was preserved.

## Modified files for this task

- `client/src/features/home/HomeHeroComposition.tsx`: removes pedestal, tomato/basil and sauce/chili decorative layers; renders exactly three separate, unchanged canonical product WebPs in an independent bottle group. Hot Chili is physically left, Thousand Island center, Sweet Chili right in every language. Source width/height attributes now match the original files.
- `client/src/features/home/home-polish.css`: replaces hero bottle/garnish positioning rules with responsive bottle-group placement and subtle contact/drop shadows. It retains the existing outer stage dimensions. Source alpha margins are compensated with CSS translation; no pixels, labels, caps or proportions are edited.
- `tests/home-hero-refinement.spec.ts`: three language cases across all four requested viewports, checking genuine canonical URLs/transparency, visible alpha bounds, aligned bottoms, unobstructed labels, containment, feature-card clearance, desktop sizing and page errors.
- `AGENTS.md`, `docs/PROJECT_CONTEXT.md`, this report: actual state and verification evidence.

All other uncommitted changes shown by Git predated this task. No HomePage, layout, navigation, translation, lower-section or footer source was edited during this refinement. No existing asset was altered or deleted; supplied garnish assets remain available on disk but are not rendered inside the hero. No other page, backend, MongoDB, AI, auth, API or environment change occurred. No package installation, paid service, Git branch mutation, commit, push or deployment occurred. Main remains untouched. The original SauceLab workspace was not accessed.

## Before and after screenshots

All captures use the running local application, reduced motion and test-only intercepted catalog/identity responses. No live record is created. EN/AR/TR were captured at 1920×1080, 1440×900, 1366×768 and 390×844.

| View | Before | After |
|---|---|---|
| Arabic 1920×1080 | [Before](screenshots/home-hero-refinement/before-ar-1920.png) | [After](screenshots/home-hero-refinement/after-ar-1920.png) |
| English 1440×900 | [Before](screenshots/home-hero-refinement/before-en-1440.png) | [After](screenshots/home-hero-refinement/after-en-1440.png) |
| Turkish 1366×768 | [Before](screenshots/home-hero-refinement/before-tr-1366.png) | [After](screenshots/home-hero-refinement/after-tr-1366.png) |
| English mobile | [Before](screenshots/home-hero-refinement/before-en-390.png) | [After](screenshots/home-hero-refinement/after-en-390.png) |
| Arabic mobile | [Before](screenshots/home-hero-refinement/before-ar-390.png) | [After](screenshots/home-hero-refinement/after-ar-390.png) |

The actual before Arabic desktop and after Arabic desktop, English desktop/mobile and Turkish desktop screenshots were opened and visually inspected. The product labels are fully visible with no image rectangles, pedestal or food props in the hero. Existing ribbons and ivory background remain visible behind the independent bottles. Images retain their original photographic perspective; no rotation or distortion is introduced.

At 1920 px the group container is 739.2 px wide. Pixel-alpha measurements (alpha > 20) give Hot Chili **424.62 px**, Thousand Island **500.35 px**, Sweet Chili **430.40 px** visible heights. Visible bottoms differ by less than **0.004 px**. The group is centered within the existing left hero area. At narrower widths it scales with the visual area, with a separate mobile percentage to retain readable labels and clearance.

The preserved elements' bounding boxes were compared before/after in all 12 EN/AR/TR layouts: header inner, hero grid, hero copy, hero actions, feature section, lower Home wrapper and footer. **Zero geometry differences** were recorded. Evidence: [before metrics](screenshots/home-hero-refinement/before-metrics.json), [Arabic after metrics](screenshots/home-hero-refinement/after-metrics-ar.json), [comparison](screenshots/home-hero-refinement/layout-comparison.json). These geometry checks supplement direct visual inspection; they are not a claim that every page pixel was compared.

## Verification

- `npm run typecheck`: passed.
- `npm run lint`: passed with zero warnings.
- `npm run build`: passed for shared/client/server.
- `npx playwright test tests/home-hero-refinement.spec.ts`: **3/3 passed**, covering 12 language/viewport combinations, actual decoded image transparency and visible bottle geometry.
- `npx playwright test tests/home-v2.spec.ts tests/home-polish.spec.ts`: **11/11 passed**, including layouts, translations, menus, CTA navigation, unavailable backend and signed-in account controls.

An initial sizing test caught a genuine intermediate responsive problem: a 740 px maximum alone allowed the product group to exceed the shorter stage at smaller desktop widths. The group now scales to 70% of the desktop visual area (capped at 740 px) and 80% on mobile. The unchanged final containment/alignment tests then passed all three languages. No tests were weakened to hide the issue.

The development services are kept running. Local preview: **http://localhost:5173/**; API: **http://localhost:5000**. No Render operation occurred. Work stops at this refinement.

Final checks: `git diff --check` passed. Direct and proxied `/api/health` returned HTTP 200 and exactly `{ "status": "ok", "service": "SauceLab API" }`. Main commit remains `2ad5435ecadb5bda128417d5530ffc21b4751a92`. In total **14 focused browser tests passed** across the two runs. Development services remain accessible on 5173/5000.
