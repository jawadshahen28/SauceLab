# Progress store locator — Prompt 016.8

Implemented December 14, 2026 at `/where-to-buy`, with store administration at `/admin/stores`. The existing administrator grant collection and cookie/session/CSRF middleware are reused. No new administrator or account was created, and no existing grant was changed.

## Implemented experience

The supplied kit's React/Leaflet structure, scoped CSS, kitchen and Istanbul imagery, generic store icon and pin artwork are adapted to the actual application. The hero uses the exact existing Products-card bottle sources via CanonicalProductImage. Gold/emerald framing, compact statistics, a six-store list, cinematic hero and three benefit blocks follow the approved reference. The map is a genuine Leaflet map with darkened real OpenStreetMap tiles; the reference's illustrated map and fictional storefronts are not presented as real map/store imagery.

City filtering, cross-language store/district search, visible counts, clickable keyboard-accessible markers, synchronized selection, zoom, fullscreen/native fallback, reset, selected store details, phone links and individual product availability are implemented. EN/AR/TR, Arabic RTL and mobile layouts are supported. The Home Türkiye promo gains one localized Find Progress Stores link; shared navigation gains Where to Buy (the footer inherits the shared navigation). Product Details gets no new button. Other page designs are unchanged.

## Real records and coordinates

The six supplied stores were inserted into a separate `stores` MongoDB collection. Import was explicitly insert-only: dry run reported six supplied/zero existing/six would-insert; apply inserted six and preserved all existing application records. There is no startup seed or silent static database substitution. The import command is `npx tsx src/scripts/seedStores.ts` from `server`, with `--apply` only for insert-only application.

All ten products are reported available at each location by the owner. Public UI explicitly describes this as owner-reported availability, not live stock or a verified commercial partnership. No new store photos were supplied with publication authorization, so all six use the neutral store icon. Internal evidence screenshots were not copied to public assets.

| Store | Pin | Verification / remaining issue |
| --- | --- | --- |
| ÖZMAR MARKET | 41.0349918, 28.9738488 | [Directory coordinate record](https://sagenearby.com/tr/detail/istanbul-beyoglu-ozmar-market) matches supplied name, address and phone. |
| Desmar Süpermarket | Pending | Supplied Google share link resolves to Desmar; no exact coordinate record was established. The supplied address remains available for directions. |
| BİG SUPERMARKET | Pending | No:52 in owner evidence and [SageNearby](https://sagenearby.com/tr/detail/big-supermarket), versus No:54 in [Yandex](https://yandex.com.tr/maps/org/big_supermarket/243223905500/). Candidate directory coordinates are deliberately not seeded while this discrepancy remains. |
| Metro Toptancı Market Adana | 36.9951315, 35.2505144 | [Directory coordinate record](https://sagenearby.com/tr/detail/metro-market-adana) matches name, address and phone; the kit's unverified candidate was not blindly reused. |
| Bravo Market | 37.0266812, 35.2764834 | [Directory coordinate record](https://tesekkurvar.com/firma/bravo-market) matches Türkmenbaşı Blv. 28/A. Supplied missing phone remains null. |
| 01 Adana Gross Market | 36.9574633, 35.3453686 | [Directory coordinate record and explicit directions destination](https://kapsayici.com/firma/01-adana-gross-market-yuregir) match name, full address and phone. |

Coordinates were extracted from actual structured coordinate records associated with the matching businesses, not city centers, screenshot geography or visual guesses. Four pins are displayed, with explicit pending-pin messages for the other two. All six actual supplied share links resolved via HTTP 200 to Google business-search destinations with matching names; no place IDs were invented. [Coordinate evidence](STORE_COORDINATE_EVIDENCE.json) records exact sources and pending cases.

## Directions, location and provider limits

Driving, walking and public transport open [Google Maps URLs](https://developers.google.com/maps/documentation/urls/get-started), using exact verified coordinates where available and the real store name/address otherwise. A starting point is optional. All six work without in-page pins. A genuine live browser check opened Google Maps for both ÖZMAR (pinned) and Desmar (address-only), with all three mode parameters verified and no unrequested origin attached.

Use My Location requests permission only on a deliberate click. Location stays in component memory for the current visit, can be cleared, is never written to MongoDB/account/localStorage and is not logged. The visible disclosure explains map tile loading and that Show route sends location to a routing service, while opening Google directions shares it with Google. Selecting/filtering does not automatically request a route. Requests are explicitly initiated, bounded, aborted on context changes/unmount and guarded against duplicate submissions.

An optional server-side OSRM-compatible adapter validates actual geometry/distance/duration and draws only returned geometry. Configure a permitted service through `STORE_DRIVING_ROUTE_URL` and/or `STORE_WALKING_ROUTE_URL`, pointing to the correct profile endpoint, e.g. an operator-hosted `/route/v1/driving` base. Walking requires a genuinely walking-configured service; do not point both at a car-only profile. Transit remains external Google Maps. These optional settings are startup-validated; no actual environment/secret file was changed.

**No permitted routing service is currently configured.** The real local route check returned **HTTP 503 `STORE_ROUTE_UNAVAILABLE`**, caused by that absent configuration. No genuine in-page route, distance or ETA was returned or claimed. Google navigation remains available. Geometry/distance/time rendering and retry/cancellation were verified with isolated provider fixtures; they are not represented as a genuine route-provider success. [Live directions evidence](STORE_DIRECTIONS_LIVE.json).

Default map tiles use the standard OpenStreetMap HTTPS endpoint, visible attribution, browser caching/referrer and no bulk/offline download feature, following the [tile usage policy](https://operations.osmfoundation.org/policies/tiles/). The default is best-effort, not an SLA-backed production tile service. CARTO's scaffold endpoint was not enabled because its [current terms](https://carto.com/legal/basemap-terms/) require an issued key. No paid service/account was activated. Operators can supply a permitted HTTPS tile template and appropriate attribution via public `VITE_STORE_TILE_URL`, `VITE_STORE_TILE_ATTRIBUTION` and `VITE_STORE_DARK_TILES=true` for native dark tiles; no current environment was edited.

## Administration and storage

Existing verified administrator accounts can add/edit/delete stores, hide/show records, set verified coordinate pairs plus their HTTPS evidence source, manage the ten product IDs and upload/remove authentic authorized photos. Anonymous and ordinary users cannot call the management API. Mutations use existing auth/grant/Origin/CSRF guards, strict Zod inputs, bounded write limits and optimistic record versions; deletion requires UI confirmation and the current version. Unknown products, duplicated availability IDs, partial/invalid coordinates and unsafe URLs are rejected. Public list/photo access is limited to active stores, including case-variant URLs; public DTOs never include MongoDB internals or image binary data.

Photo upload requires an explicit publication-authorization assertion, a 5 MB bound, JPEG/PNG/WebP signature and successful actual decoding. Existing local FFmpeg normalizes one image to at most 800×600 WebP, strips metadata and has process/concurrency/time limits. The normalized photo is stored in the same MongoDB store document (at most 2 MB); replacing/deleting a photo or store leaves no external file orphan. Standard database backups therefore include store photos. The administrator account and live stores were not used as test fixtures; mutations/photo tests used a fresh isolated local database and were cleaned up.

## Executed verification and screenshots

- Root `npm run typecheck`: passed.
- Root `npm run lint`: passed with zero warnings. The supplied unintegrated `store-locator-kit/code` is excluded from repository lint; its irregular whitespace was not edited or allowed into application code.
- Root `npm run build`: passed; final CSS-only refinement is covered by the final production build run.
- `npx playwright test tests/stores.spec.ts --workers=1`: **8 passed in 1.2 minutes**, covering EN/AR/TR at 1440/768/390 px, city/search/empty/reset, marker/list synchronization, fullscreen/zoom, all travel modes and address-only directions, optional origin/denial/clear, honest backend/provider failure and explicit retry/geometry, existing admin session editing/deletion and non-admin denial.
- `npx tsx --test tests/stores.test.ts` from server: **5 passed**, covering real isolated MongoDB records and authorization/CSRF/origin/input/version/visibility/photo/route/deletion boundaries. Route success uses a clearly isolated local mock upstream; image normalization uses an isolated test image.
- After the final CSS-only contrast/card refinement, the three EN/AR/TR layout/directions cases passed again in **54.9 seconds**, the five isolated backend cases passed again, the production build passed, and final real-tile screenshots were recaptured and inspected. The insert-only import dry run then reported **six existing / zero would-insert**. No further live write occurred.
- Actual-site browser captures loaded real tiles: EN desktop 1440, AR desktop 1672, AR mobile 390 and TR mobile 390. Each had six cards/four pins, no overflow, no page errors and only HTTP 200 tile responses. [Live capture results](STORE_LIVE_BROWSER.json).
- Actual live zoom changed tile coordinates; filtering Adana returned three stores and three pins; selecting the ÖZMAR pin synchronized its card. Both pinned/address-only Google destinations opened genuine Google Maps pages. No real user location was requested for verification; the route-endpoint probe used an explicitly synthetic origin.
- Direct and proxied health/readiness/catalog/stores checks passed; ten original MongoDB products, six active stores, four pins, no store photos. Guest admin returns 401. [Runtime evidence](STORE_RUNTIME.json).
- [Protection audit](STORE_PROTECTION.json): 359 existing source/assets/environment files checked, 351 identical. Only the eight intended integration files changed. Existing authentication/session code, secrets, calculation engines, Lab/assistant, product/list/detail components and original artwork remain unchanged.

Screenshot comparison:

- [Approved reference](../store-locator-kit/reference/approved.png)
- [Actual English desktop](screenshots/stores/live-en-1440.png)
- [Actual Arabic desktop](screenshots/stores/live-ar-1672.png)
- [Actual Arabic mobile](screenshots/stores/live-ar-390.png)
- [Actual Turkish mobile](screenshots/stores/live-tr-390.png)

The reference uses fictional shop photos/names and an illustrative map. The actual page keeps the same broad hero/list/map/statistics/benefit composition while showing real addresses, neutral store icons, real geographic tiles and only verified pins. Comparison is visual, not a claim of pixel identity.

Initial attempts exposed three implementation/tooling issues: optional i18next options typing, React compiler constraints on manually memoized translation values, and an admin field label containing its help text. These were corrected without suppressing application lint rules. Earlier browser attempts used invalid mock session fields/CSRF length; fixture correction preserved strict authentication validation. One live marker script selected an overlapping Adana marker before reset settled; its final run selects the distinct ÖZMAR marker and passes. These earlier attempts are not counted as clean runs.

## Modified files

Existing application integration files: `client/src/App.tsx`, `client/src/lib/navigation.ts`, `client/src/pages/HomePage.tsx`, EN/AR/TR translation JSON files, `server/src/routes/index.ts`, `shared/src/index.ts`. Tooling: `client/package.json`, root `package-lock.json`, `eslint.config.js`. Documentation: AGENTS.md, PROJECT_CONTEXT.md and this report/evidence/screenshots.

New client files: `features/store-locator.css` (kit CSS), `features/stores/{StoreLocator,StoreMap,AdminStores}.tsx`, `features/stores/stores.css`, `features/stores/mapProvider.ts`, `pages/{WhereToBuyPage,AdminStoresPage}.tsx`, `services/stores.ts`; four exact kit assets under `public/assets/stores/` (kitchen.webp, istanbul.webp, store.svg, pin.svg).

New shared/backend files: `shared/src/stores.ts`; `server/src/{controllers/stores.ts,routes/stores.ts,models/Store.ts,services/storePhotos.ts,services/storeRouting.ts,data/progress-stores.json,scripts/seedStores.ts}`. Tests: `tests/stores.spec.ts`, `server/tests/stores.test.ts`. New exact dependencies: Leaflet 1.9.4, React Leaflet 5.0.0, @types/leaflet 1.9.21.

Both development services remain running on 5173/5000. No Gemini request, engine/animation change, authentication redesign, real email, deployment or paid service occurred. Existing MongoDB records were preserved; the only live writes performed for this task were the six authorized real store inserts. Remaining data work is the two pending pins and authentic authorized store photos; in-page routing requires an explicitly configured permitted provider.
