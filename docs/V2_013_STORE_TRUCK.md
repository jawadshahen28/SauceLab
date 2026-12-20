# V2-013 Store Locator and proposed mobile truck

## Store diagnosis and recovery

The initial live check returned the exact health contract, but `/api/ready` reported `database.status: disconnected`. Both direct and Vite-proxied `/api/stores` returned HTTP 503 `DATABASE_UNAVAILABLE`; the proxy and frontend API path were working. `server/.env` contains a MongoDB URI, and the server already retries connections. DNS SRV resolution timed out in the restricted shell but resolved three records in an unrestricted read-only check. The API connected briefly, then disconnected again; an unrestricted read-only Mongoose client connected to the same Atlas URI and counted six active records. Restarting this workspace's two local dev services with normal network access restored the API connection. Direct and proxied `/api/stores` then returned all six existing records. No seed, production write or environment change was performed.

When the database is unavailable, the Locator now uses the six pre-existing, owner-supplied records in `server/src/data/progress-stores.json` as an explicitly labelled **directory preview**. The retry button requests the live API again. The response is never labelled as MongoDB data and the fallback does not write or invent records. A successful API response always replaces it. The truck remains separate from both sources.

Read-only TCP probes to all three resolved Atlas nodes were open. The evidence points to network access in the former local API process; it does not establish an Atlas outage. The preview protects the public Locator if a future connection drops.

## Proposed mobile truck

The Progress Mobile SauceLab appears as a proposed Taksim Square pin at **41.0369, 28.9850**, with its own card and Mobile Truck filter. Clicking the card focuses the map at zoom 15; clicking the marker selects the card and opens its information popup. It is absent from the store count and the Adana filter. EN, AR and TR text identifies it as **Coming Soon in Türkiye**, a **Proposed Launch Location**, and **Live GPS Tracking — Coming Soon**. No live location feed, operating status, store availability or route is implied. The existing Istanbul hero and store design remain in place.

The supplied image was found as `progress-mobile-truck (1).webp` at the project root (the unsuffixed path in the message was absent). It was visually inspected, then copied byte-for-byte to `client/public/assets/stores/mobile-truck.webp` for this local design preview. The source image remains untouched.

## Verification

Eight focused browser cases passed, covering the six store records, truck marker/card/image, city and truck filters, marker selection, RTL and EN/AR/TR desktop/mobile layouts, the outage preview/retry, and the live localhost request. Three existing locator marker/keyboard cases and four store filter/outage cases passed. An existing marker case initially timed out because the new truck overlapped an Istanbul pin at country zoom; marker ordering and the test target were corrected, and its focused rerun passed. Root typecheck, zero-warning lint and production build passed. An unrestricted live browser case loaded real OpenStreetMap tiles and the supplied image; final screenshots are in `docs/screenshots/v2-013/`.

The 15-case combined run passed 14 cases and its live case hit `ECONNREFUSED` while the stale API watcher was being stopped. Once the newer watcher owned port 5000, that live case passed separately with six MongoDB records and real map tiles. The final direct and proxied store endpoints each returned six records. The complete screenshot set includes [live stores](screenshots/v2-013/live-local-en-1440.png), [live truck selection](screenshots/v2-013/live-truck-en-1440.png), and [EN](screenshots/v2-013/truck-en-390.png), [AR](screenshots/v2-013/truck-ar-390.png), and [TR](screenshots/v2-013/truck-tr-390.png) mobile captures. Matching 1440 px captures are in the same directory.

## Scope

Application files: `client/src/features/stores/StoreLocator.tsx`, `StoreMap.tsx`, `v2/code/LocatorV2.tsx`, `v2/code/locator-v2.css`, `v2/assets/truck-pin.svg`, `client/src/services/stores.ts`, `client/public/assets/stores/mobile-truck.webp`, and the EN/AR/TR translation files. Tests: `tests/v2-013-store-truck.spec.ts`, `tests/stores.spec.ts`, `tests/locator-v2.spec.ts`. No backend, database, Gemini, authentication, prediction, original-project, push or deployment change was made.
