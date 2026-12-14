# SauceLab

**Mix. Predict. Innovate.**

A sauce innovation platform centered on Progress products, targeting Türkiye and international users. Home, About, Products, details and the functional Interactive Lab are implemented alongside the MongoDB-backed Product API and real Personal/Restaurant accounts, Login/Register/Profile/Settings and protected My Lab. Prompt 005.1 adds mandatory email verification through Brevo; Prompt 006 adds measured mixtures, original bottle selection, composition, editing, undo/redo/reset and isolated local drafts. Prompt 007/007.1 add reliable original-bottle pouring, a steel bowl and weight-scaled deposits. Prompt 008 adds automatic/manual stirring, gradual illustrative blending, remixing and persisted presentation history. Prompt 009 adds an independent deterministic flavor engine and live analysis with transparent heuristic provenance, missing-data coverage, optional exact local costs and an allergen-information foundation. AI and permanent recipes remain future phases. Deadline: **December 20, 2026**. Progress branding is for the local design preview; public use requires approval.

## Flavor analysis and pending product data

Open http://localhost:5173/lab for live estimates from the committed recipe. Six relative sensory axes, separate chili heat/pungency, artistic color, conservative apparent texture, source coverage and missing-data ranges run locally without AI or internet requests. Expand details for accessible radar/meters, optional visit-local user-entered prices and allergen gaps. Current profiles are uncalibrated category assumptions, not measurements or manufacturer specifications. `POST /api/analysis/mixture` exposes the same shared guest calculation. No database records or schemas changed.

**Pending, not complete:** clear back-label photographs are still required for all ten approved Progress products. Label ingredients/nutrition/contains/may-contain/manufacturer/storage/preparation/formulation stay unknown until verified. Actual prices, tasting evaluations, real mixtures and physical measurements are separate evidence tasks. See [PRODUCT_DATA_COLLECTION.md](docs/PRODUCT_DATA_COLLECTION.md) and [FLAVOR_ENGINE.md](docs/FLAVOR_ENGINE.md) for the checklist, architecture, formulas, limitations, final executed checks and screenshots.

Prompt 009 verification: **54 unit, 36 isolated API and the final complete 71/71 browser cases passed** (9.4 minutes), plus typecheck, zero-warning lint and all builds. The required 100 g/110 g continuous workflow, exact synthetic cost, prior pouring/mixing/account tests and EN/AR/TR/RTL matrices passed. Earlier failed/interrupted runs and their fixes are recorded in FLAVOR_ENGINE.md. Live frontend/API remain on 5173/5000, readiness connected, ten approved unique MongoDB product IDs available and complete environment fingerprint unchanged. No live writes or real emails occurred.

## Start

Use Node.js **22.22+ or 24+** (24 LTS recommended), npm **10+**:

```sh
npm install
npm run dev
```

Root development first builds shared contracts, then watches shared/client/server. No credentials are needed: the API starts without MongoDB, and the UI explicitly labels its bundled offline catalog. No real .env file is created by setup.

- Frontend: http://localhost:5173
- API liveness: http://localhost:5000/api/health
- Database readiness: http://localhost:5000/api/ready
- Products: http://localhost:5000/api/products
- Example product: http://localhost:5000/api/products/hot-ketchup

Readiness/products return **503 while MongoDB is not configured**; liveness keeps its original exact success response. UI source notices appear for loading, empty database and offline fallback, with retry. Successful database loads and backend health checks do not clutter the public layout.

### Same-network phone access (development)

Open `http://<laptop-private-IPv4>:5173` from a phone on the same trusted Wi-Fi; the Lab is at `/lab`. Vite listens on all interfaces, and relative `/api` requests proxy to Express on `127.0.0.1:5000`, which remains private to the laptop. Set `CLIENT_URL` in the existing `server/.env` to the exact frontend origin and restart if the laptop's Wi-Fi address changes. On Windows, allow inbound TCP 5173 only on the Private profile and local subnet; do not expose port 5000 or change firewall settings for an untrusted/public network.

## Commands

| Command | Purpose |
|---|---|
| npm install / npm ci | Install all workspaces / clean locked install |
| npm run dev | Build shared, then watch all three workspaces; Ctrl+C stops them |
| npm run build | Build shared contracts, frontend and backend, in dependency order |
| npm run typecheck | Check shared, client, server source/tests, browser tests/config |
| npm run lint | ESLint with zero warnings allowed |
| npm run test:unit | Pure mixture/analysis/cost calculations, history, restoration and local draft storage checks |
| npm run db:seed | Explicit insert-only seed; requires private MONGODB_URI |
| npm run test:api | Isolated local MongoDB/model/API/seed tests; never a real configured URI |
| npx playwright install chromium | One-time browser download |
| npm run test:e2e | Browser/API regressions; builds shared and waits for API liveness |
| npm run build -w shared | Required first when using workspace scripts independently |
| npm run dev -w client / npm run dev -w server | Run one workspace after shared is built |
| npm run start -w server | Run compiled backend after root build |
| npm run preview -w client | Inspect compiled frontend at port 4173; production API routing is separate |

The first API test run downloads a large free MongoDB binary on Windows into ignored .cache/mongodb-binaries. It is not downloaded during normal npm install. The test-only core package is not an application runtime dependency. The complete browser suite now uses one worker to keep real-time video/input responsive and avoid request bursts against the unchanged development API rate limit. Run builds and browser tests sequentially so the shared watcher does not restart the API during a test.

## Database configuration

Only put a real connection string in **server/.env** as MONGODB_URI, or in the private server process environment. Never paste it into chat or put it in Vite/client configuration. If no real server/.env exists, copy server/.env.example; otherwise edit the existing file without overwriting it. Include an explicit database name in the URI.

See [DATABASE.md](docs/DATABASE.md) for exact free Atlas setup, database user/IP requirements, connection lifecycle, schemas, units, data integrity and test isolation. After configuring privately, restart development, verify /api/ready reports connected, then run:

```sh
npm run db:seed
```

The seed validates and inserts missing approved IDs only. It never deletes records, overwrites existing verified information, seeds on startup or creates users/recipes/experiments/supporting ingredients. A missing URI exits nonzero. **Atlas was verified on December 7, 2026:** the `saucelab` database contains all ten approved products without duplicate IDs/slugs, and the frontend retrieves them through the live API. The owner subsequently corrected the duplicated URI prefix privately. A clean plain `npm run dev` restart now connects without overrides. Prompt 005 wrote only the authorized missing JWT_SECRET; the agent did not edit MongoDB credentials.

Environment keys remain PORT (5000), NODE_ENV (development), CLIENT_URL (the frontend origin; localhost by default), MONGODB_URI, JWT_SECRET and reserved AI_PROVIDER/GEMINI_API_KEY/GEMINI_MODEL. JWT_SECRET must be a private cryptographically random value of at least 43 characters; Prompt 005 generated a missing value locally without displaying it or changing other values. Empty database/AI/auth values still allow public startup; account endpoints return 503 if authentication is not configured. Changing PORT also requires changing the Vite proxy. No paid service is enabled. See [authentication setup and security](docs/AUTHENTICATION.md).

## Structure and architecture

```text
SauceLab/
  shared/src/          Catalog/mixture contracts, versioned analysis engine, visual presets
  client/
    public/assets/     Existing real product/logo/background assets
    src/
      features/products/  API-backed catalog context, DTO adapter, images, Lab contract
      features/home/      Existing real-bottle composition
      features/lab/       Mixture state, local drafts, pouring controller, steel bowl and controls
      pages/              Home, About, Products/details, Interactive Lab, account/future routes
      components/         Shared brand/navigation/footer/accessibility
      services/           Typed API requests and runtime decoders
      locales/{en,ar,tr}/  Interface translations; product text is shared data
      styles/             Existing tokens plus page/status styles
  server/src/
    config/            Validated environment and single MongoDB lifecycle
    models/            Product, Ingredient, User, Recipe, Experiment
    validators/        Product query and whole-record validation
    services/          Read-only product queries and insert-only seed
    controllers/       Health/readiness/product HTTP handling
    scripts/           Explicit seed CLI
    middleware/        Existing safe errors/input validation/security integration
    ai/{engine,providers}/  Reserved; no AI implemented
  server/tests/        Isolated MongoDB/model/API tests
  tests/               Chromium/API regressions
  docs/                Context, roadmap, asset/catalog/database/API contracts
  assets-source/       Preserved originals
  references/designs/  Reference archive destinations
```

Mongoose code and credentials stay on the server. Shared DTOs/Zod schemas contain public catalog data only. The Product API reads real MongoDB data with safe server-built queries; it never returns fallback as database data. A single client CatalogProvider shares responses across all five product-consuming views. Cross-language search/category behavior, EN/AR/TR, Arabic RTL, original assets, routes and /lab?product=<stable-id> are preserved.

Products have stable public IDs independent of private MongoDB ObjectIds. Source metadata distinguishes editorial suggestions, estimates, human ratings and actual measurements. Missing scientific/allergen/price information stays null. User hashes and session records are stripped from serialization. Lab-tested recipes require verified matching experiment evidence, separate from recipe origin. Authentication and authenticated self-profile/password endpoints are implemented; there are no public product-write, recipe or experiment endpoints.

## Further documentation and verification

Prompt 008 adds automatic stirring, optional mouse/touch stirring, a metallic SVG spoon, progressive marbling, an illustrative blended surface, dry-only blending, adding to a blended base and remixing. Completed blends persist with the existing local drafts and undo/redo history; mixing never changes quantities. The independent browser-frame drivers preserve the Prompt 007.1 repeated-pour fix. Prompt 009 now adds local flavor analysis; Gemini and permanent recipe saving remain future work. Open http://localhost:5173/lab. See [MIXING_SIMULATION.md](docs/MIXING_SIMULATION.md) for architecture, limitations, files, verification and visual evidence.

Prior Prompt 007 validation: typecheck, zero-warning lint, all builds, 16 unit tests, 27 isolated API tests and 51 browser tests passed. Final localized responsive/progress checks passed, and the live development/compiled Lab consumed ten MongoDB products without fallback. Historical visual evidence is recorded in PROJECT_CONTEXT.md.

Prompt 008 verification: typecheck, zero-warning lint, all builds, 29 unit and 27 isolated API tests passed. The full browser run passed 63/64 and exposed an Undo stacking overlap; it was fixed in the UI, and the unchanged navigation regression plus all prior pouring cases passed in the final 12/12 headed run. The continuous mixing case ends at exactly 100 g after remixing, undo/redo and refresh. The 37.40-second actual recording is `test-results/mixing-008-continuous.webm`; full results, file inventory and reviewed screenshots are in MIXING_SIMULATION.md.

- [POURING_ANIMATION.md](docs/POURING_ANIMATION.md): exact-once accepted additions, independent browser-frame timeline, original bottle/nozzle anchors, illustrative deposits/flow, interruption and reduced-motion behavior. Pouring preserves a completed blended base; stirring is a separate operation.

- [INTERACTIVE_LAB.md](docs/INTERACTIVE_LAB.md): public /lab workflow, original API-backed bottles, proposed supporting ingredients, exact gram arithmetic, bounded history, responsive SVG workbench and guest/account local draft isolation. `npm run test:unit` runs pure mixture/storage checks; browser and API checks remain separate. No laboratory operation writes a database recipe or requires a login, AI key or paid service.

- [EMAIL_VERIFICATION.md](docs/EMAIL_VERIFICATION.md): Brevo backend configuration, independent secret, OTP lifecycle, pending cookies, durable daily budgets, authorized development cleanup and delivery-test boundaries. Normal sessions require verified email. Registration returns pending state, and an unavailable provider never bypasses verification. EMAIL_DAILY_LIMIT defaults to 50 and EMAIL_ACCOUNT_DAILY_LIMIT to 5. Actual keys/sender/secret belong only in server/.env; no real codes/credentials appear in examples.

Prompt 005.1 verification: typecheck/lint/build, 27 isolated API tests and 33 browser tests passed. One authorized live Brevo message was accepted (HTTP 201); inbox receipt is unconfirmed. Authorized cleanup removed one legacy unverified account with no owned recipes/experiments; zero accounts remained and ten approved products were preserved. Development servers remain running normally. No automated test sent real email or wrote test accounts to Atlas.

- [AGENTS.md](AGENTS.md): complete engineering/content constraints and current state.
- [PROJECT_CONTEXT.md](docs/PROJECT_CONTEXT.md): executed checks, current DB status and pending Atlas verification.
- [ROADMAP.md](docs/ROADMAP.md): work packages and deferred scope.
- [ASSETS.md](docs/ASSETS.md): original asset mapping, licensing and local branding approval.
- [PRODUCT_CATALOG.md](docs/PRODUCT_CATALOG.md): IDs, categories and Lab handoff.
- [API.md](docs/API.md): routes, responses, errors, frontend data/fallback contract.
- [DATABASE.md](docs/DATABASE.md): setup, models, non-destructive seeding and future AI retrieval.

Production output is built, **not deployed**. Hosting requires SPA history fallback, same-origin /api reverse proxy, TLS and correct CORS. Deploy server/dist and shared/dist with production workspace dependencies; copying server/dist alone is insufficient. Review proxy trust and distributed rate limits before multi-instance hosting. No public publication, paid service or remote repository is configured.
