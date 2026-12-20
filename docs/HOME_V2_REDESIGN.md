# Home V2-001 — approved premium redesign

Implemented December 16, 2026 in `C:\Users\Lenovo\Desktop\SauceLab-V2`, on the existing `feature/light-mode` branch. This supersedes the earlier dark Home design only. The approved kit and both reference images were read and visually inspected.

## Changes and protected scope

- `client/src/pages/HomePage.tsx`: live SauceLab hero wordmark, supplied illustrations for the three existing feature links, a translated lower-section introduction. Existing slogan, description, CTA destinations, product/Türkiye promotions, process, audiences and final CTA remain.
- `client/src/features/home/HomeHeroComposition.tsx`: separate canonical Hot Chili, Thousand Island and Sweet Chili photographs, supplied stone platform and decorative garnish layers. Thousand Island is centered and tallest; hero physical placement remains left in RTL.
- `client/src/features/home/home-polish.css`: Home-scoped ivory/burgundy/gold styling for the complete page, navigation capsule, account menu, language selector, mobile menu, honest unavailable-catalog notice and footer. Replaces earlier dark Home polish. Responsive cards, logical directions, focus indicators and reduced-motion handling remain.
- `client/src/layouts/AppLayout.tsx`: route-derived `home-v2-shell` class on `/` only. Shared header/footer behavior is reused without changing authentication or navigation logic.
- `client/public/home-v2/`: all 13 kit assets copied byte-for-byte. The three hero photographs instead reference the authoritative existing `/assets/products-redesign/bottles/` URLs. Reference screenshots are never page backgrounds. No existing product artwork was modified.
- `tests/home-v2.spec.ts`: mocked EN/AR/TR viewport, image, navigation, persistence, fallback and signed-in account-menu coverage.
- `AGENTS.md`, `docs/PROJECT_CONTEXT.md`, this report: actual state and evidence.

No backend, shared engine, Lab, assistant, authentication logic, environment file, product page, experiment system or Store Locator source changed. The CSS variables apply only beneath the Home shell and stop applying after navigation. No dependency installation, AI/email request, account write, production database mutation, deployment, Git commit, merge or push was performed. Main was not modified; observed main commit is `2ad5435ecadb5bda128417d5530ffc21b4751a92`. No Render operation occurred. Work stopped at Home; Products awaits owner approval.

## Screenshots and visual comparison

Authoritative references: [approved user reference](../home-v2-kit/reference/approved-user.webp), [higher-resolution reference](../home-v2-kit/reference/approved-full.png).

- [Before, Arabic desktop](screenshots/home-v2/before-ar-desktop.png). Captured before implementation; its initial viewport is the comparison baseline. Some offscreen reveal sections had not yet animated when this full-page baseline was captured.
- [After, Arabic at reference size 1198 × 669](screenshots/home-v2/reference-comparison-after.png).
- [After, Arabic 1672 px full page](screenshots/home-v2/after-ar-1672.png).
- [After, Arabic 1440 px](screenshots/home-v2/after-ar-1440.png), [1920 px](screenshots/home-v2/after-ar-1920.png), [390 px mobile](screenshots/home-v2/after-ar-390.png).
- [English desktop](screenshots/home-v2/after-en-1440.png), [English mobile](screenshots/home-v2/after-en-390.png).
- [Turkish desktop](screenshots/home-v2/after-tr-1440.png), [Turkish mobile](screenshots/home-v2/after-tr-390.png).
- [Arabic signed-in header](screenshots/home-v2/account-ar-desktop.png), [English](screenshots/home-v2/account-en-desktop.png), [Turkish](screenshots/home-v2/account-tr-desktop.png). The visible outline in these captures is the tested keyboard focus indicator. Accounts are mocked, never real records.

All three languages were captured at 1198×669, 1672×941, 1440×900, 1920×1080 and 390×844. Screenshots are local evidence under the existing ignored screenshots directory. After captures scroll through the page to reveal all lower sections. Desktop and mobile Arabic images, the initial and refined reference-sized captures, and both supplied references were directly inspected.

Reference comparison: ivory capsule, burgundy active navigation/buttons, original three-bottle order, central taller Thousand Island, warm background/ribbons, garnish, platform and RTL Lab/AI/experiments ordering reproduce the supplied composition. The feature strip starts around y=470 at 1198 px compared with about y=462 in the reference. Visual iteration removed an inherited green button shadow, corrected legacy RTL translation of the bottle stage and refined stage height and bottle/platform alignment.

Remaining differences: this is not pixel-perfect. Canonical photographs have authentic 380 g labels, different lighting, silhouettes and perspective from the illustrative reference. The supplied SVG background/platform provide simpler kitchen blur and stone texture; feathered garnish crops retain cream backing as documented by the kit. System Arabic typography and existing truthful copy wrap differently; the slogan retains “Predict” rather than the reference's illustrative “Taste.” Header controls retain the existing destinations/icons and responsive menu behavior. Mobile stacks copy, stage and cards. Lower sections extend the approved palette because no full lower-page reference was supplied.

## Executed verification

- Root `npm run typecheck`: passed after fixing the new test's DOM image narrowing.
- Root `npm run lint`: passed with zero warnings.
- Root `npm run build`: passed for shared/client/server after final application CSS changes.
- `npx playwright test tests/home-v2.spec.ts tests/home-polish.spec.ts`: **8/8 passed** on the stable rerun, including 15 new screenshot layouts and existing five-width Home regressions. Checks cover overflow, decoded images, translated key alignment, physical hero positions, CTA URLs, language persistence/RTL, mobile menu Escape/focus, unavailable API rendering, Lab navigation and non-Home footer restoration.
- `npx playwright test tests/home-v2.spec.ts -g signed-in`: **3/3 passed**, EN/AR/TR mocked account dropdown open/Escape/focus and 390 px containment.
- Tools TypeScript check rerun after the added account tests: `npx tsc -p tsconfig.tools.json` passed.
- Exact direct and proxied health responses: HTTP 200 with `{ "status": "ok", "service": "SauceLab API" }` at ports 5000 and 5173.
- `git diff --check`: passed; all 13 copied kit assets match source bytes. Final source diff is confined to the four Home/layout files above plus the listed new tests/assets/docs.

Actual intermediate attempts: initial development startup discovered an existing Vite command lock; a second startup attempt could not bind the occupied ports, so existing processes were preserved. A Vite dependency-cache mismatch then caused `Failed to fetch dynamically imported module` on Lab navigation; the first broader regression had three Lab bowl-visibility failures. Touching the V2 Vite config timestamp (without changing its content) restarted the existing V2 server and cleared the stale dependency URL. One Turkish screenshot run overlapped that restart and lost its execution context. The unchanged full rerun then passed 8/8. A first isolated screenshot matrix had also passed 3/3 before refinement. No claim that the earlier failing runs passed is made.

Development services remain accessible at http://localhost:5173 and http://localhost:5000. Health checks are liveness-only; no production database operation was needed. New Home tests intercept all API routes and use supplied seed products as explicitly test-only browser fixtures. Existing Home tests mock catalog and identity. The local preview honestly displays its existing catalog notice when backend catalog data is unavailable; its message/retry behavior is preserved and recolored to match Home.

Final runtime note: the credential-free API watcher started during verification and remains running with MongoDB, JWT, Gemini and email secrets explicitly empty in its process environment; no `.env` file was edited. It reports catalog unavailable honestly. The existing V2 frontend remains available on 5173. Both health endpoints were checked again after the final documentation update and returned the exact HTTP 200 contract.
