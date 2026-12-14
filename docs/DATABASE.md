# Database architecture and setup

## Prompt 009.4 product label and nutrition data

The existing Product document now has product-only `ingredientLabels` and `nutritionData` fields. They preserve per-label/per-nutrient provenance, original nutrition values, unknown values, review requirements and conflicting language variants without changing the existing IDs, images, translations, or legacy Ingredient nutrition schema. `GET /api/products` returns the strict shared contract. The user-supplied values are not independently verified against current back-label photos; demo estimates, the Yellow Mustard energy value and Amba label conflict retain their explicit restrictions. See [PRODUCT_NUTRITION.md](PRODUCT_NUTRITION.md) for all supplied values and calculation rules.

Existing databases use an explicit dry-run-first migration:

```powershell
npm run db:migrate-product-data -w server
```

The preview reads only the ten approved product IDs, fails if any are missing, and prints each changed field plus the proposed ingredient/nutrition payload. It creates no products and changes no records. Review the complete preview before any update. `npm run db:migrate-product-data -w server -- --apply` updates only `ingredients`, `ingredientLabels`, `nutritionData` and `updatedAt` on those ten product records; it does not delete records, touch other collections or modify images/translations. The explicit `--apply` command has **not** been run against Atlas. The migration is exercised against an isolated fresh MongoDB test database, including dry-run immutability, preservation of other Product fields/records and idempotent rerun.

## Prompt 009 analytical data boundary

At the original Prompt 009 release, Flavor Engine v1.0 used independently versioned `shared/src/analysis` profiles keyed by existing source/ID identities; no database schema or migration was required at that phase. Prompt 009.4 above supersedes that boundary only for supplied product ingredient/nutrition fields. Ten Product identities, users, immutable experiments and unrelated records remain intact. Twelve proposed supporting profiles do not activate or seed Ingredient records. Database-backed and offline catalogs use the same analysis registry.

The typed profile contract supports optional field-level verified-label/experimental/heuristic/unknown provenance, version, source reference, verification, timestamp, notes and sensory assumption intervals. Future reviewed data can replace individual fields in the registry or a dedicated adapter without overwriting verified product presentation data. Existing legacy sensory/allergen/price fields are not silently treated as trusted analytical data: their mapping needs field/formulation-specific evidence. Allergens aggregate only verified manufacturer declarations with separate contains/may-contain and label/formulation versions. Real price records can carry sources; public manual entries are explicitly user-entered.

`ExperimentEvidence` prepares exact composition, profile versions, protocol, evaluation method/count/date, sourced sensory scores, media and notes. Existing Experiment already stores procedure, anonymous ratings, measurements, pre-test predictions and immutable verified evidence; a future adapter must retain those distinctions. Exact composition/profile-version comparison is supported without training or modifying predictions. No fictional experiment, calibration or live record write occurs. See [FLAVOR_ENGINE.md](FLAVOR_ENGINE.md).

**Pending:** clear back-label photographs for all ten Progress products remain unprovided, with separate price/sensory/experimental/physical evidence tasks. See [PRODUCT_DATA_COLLECTION.md](PRODUCT_DATA_COLLECTION.md); do not mark manufacturer collection complete.

Prompt 004 combines opt-in database initialization, five core models and the read-only Product API. **Live Atlas verification completed December 7, 2026:** readiness connected, ten approved products inserted into `saucelab`, read-only verification found no duplicate IDs/slugs, and the frontend consumed live API data. The owner subsequently corrected the initial duplicated URI prefix privately. A clean plain npm run dev restart now connects without overrides. Prompt 005 generated only the missing JWT_SECRET as authorized and did not edit MongoDB credentials. Isolated local MongoDB tests remain separate from this live verification.

## Configure MongoDB Atlas privately
1. Create/select an explicitly **Free** Atlas cluster. Do not enable Flex/dedicated tiers, paid upgrades or billing-dependent features for this project. Follow the [official free-cluster setup](https://www.mongodb.com/docs/atlas/tutorial/deploy-free-tier-cluster/).
2. Create a database user restricted to the intended `saucelab` database. A seed run needs write/index permissions; a future deployed read-only product service can use a separate read-only user. An Atlas website account is not a database user.
3. Add only your development machine's current IP to the Atlas project access list. Update it when the IP changes. Avoid an unrestricted public access rule. See [Atlas connection requirements](https://www.mongodb.com/docs/atlas/connect-to-database-deployment/).
4. Choose Connect → Drivers and obtain the MongoDB connection string. Include an explicit database name such as `saucelab`; URL-encode password characters as required by the driver.
5. If `server/.env` does not exist, copy `server/.env.example` to `server/.env`. If it already exists, edit only the needed variable; never overwrite it. Put the real URI in **`MONGODB_URI` inside `server/.env`**, or supply it as a private server process environment variable. Never put it in client/Vite variables, a tracked file, a command argument, screenshots or this conversation.
6. Restart `npm run dev`, check `/api/ready`, then explicitly run `npm run db:seed`. No paid cluster is created or managed by this code.

Example **shape only**, not usable credentials:

```dotenv
MONGODB_URI=mongodb+srv://<database-user>:<encoded-password>@<cluster-host>/saucelab?retryWrites=true&w=majority
```

The server reads its `.env` relative to the configuration module in both source and compiled execution. Existing environment variables take priority. Empty URI is valid for credential-free development. Invalid configuration reports variable names only. Never paste a password or full URI into chat.

## Lifecycle and availability
`server/src/config/database.ts` owns one default Mongoose connection and a shared in-flight connection promise. Automatic query buffering and automatic startup collection/index creation are disabled. Initial selection/connect timeouts are 5 seconds, socket timeout 10 seconds, heartbeat 5 seconds and pool maximum 5. Failed initial connections retry every 30 seconds; the driver's normal reconnection behavior handles connection loss after a successful connection. Logs contain fixed status messages, never connection strings or raw driver errors. See [Mongoose connection behavior](https://mongoosejs.com/docs/connections.html).

The API listens independently of database availability. Readiness distinguishes `not_configured`, `disconnected` and `connected`; it pings MongoDB before claiming readiness. `/api/health` remains the original exact liveness response and never implies DB/AI readiness. Product reads fail with 503 while MongoDB is unavailable; the server never substitutes the bundled catalog as a database response.

SIGINT/SIGTERM stops connection retry, closes HTTP requests and disconnects Mongoose, with a 10-second shutdown deadline. Starting the database manager repeatedly does not create additional connections. Normal startup never seeds data or creates accounts.

## Shared catalog contract
The `@saucelab/shared` npm workspace owns Zod contracts, normalization/filtering and the ten-product source at `shared/src/seed.ts`. Existing names, translations, descriptions, uses, browsing categories, pairings, assets, IDs and slugs were migrated from the approved client catalog. Product-specific localized strings are no longer duplicated in the UI translation files. UI labels still use i18next; localized product maps are selected using the same active language.

Products have private MongoDB `_id` values plus immutable unique public `productId`; DTOs expose it as `id`. Slugs are unique. Current public IDs remain mexicano, barbecue, hot-chili, hot-ketchup, ketchup, amba, mustard, thousand-island, sweet-chili and mayonnaise. Never replace them with MongoDB ObjectIds in routes or Lab links.

## Collections and relationships
All five models use timestamps, strict Mongoose field definitions, stable public identifiers, unique indexes and whole-document Zod validation. Nested scientific/source payloads use explicit Zod contracts with finite-number/unit/range checks. Controlled writes use validated document saves; unsafe query updates/replacements are rejected. Prompt 005 adds authenticated self-profile/password operations and registration; product/ingredient/recipe/experiment writes remain private. Internal atomic session revocation is explicitly scoped by authenticated identity and increments the concurrency version. Future bulk/administrative writes must retain full validation, authorization and evidence checks.

| Collection | Core fields and indexes | References and safeguards |
|---|---|---|
| products | unique productId/slug; localized names/descriptions/uses; brand; active catalog flag; categories; weight in g; main/card images; source/verification records; active/order and category indexes | Source-backed ingredient/nutrition/allergen/sensory/price data nullable. Active means included in the digital catalog, not a physical stock claim. |
| ingredients | unique ingredientId; localized names; spice/extra-ingredient category; nullable image; g unit; proposed/active/unavailable status; verification/sources; category/status index | Active entries require verification and sources. The proposed UI list is not seeded as active ingredients. |
| users | unique userId and normalized email; name; Argon2id passwordHash; personal/restaurant type; EN/AR/TR preference; validated restaurant business/type/country/city; at most five expiring session-ID hashes | No guest records. Restaurant requires business name/type/country; city optional. Hash/session data is removed by serialization; public DTOs whitelist user fields. Prompt 005 adds real registration/login/profile/password operations with optimistic concurrency and revocable JWT cookies. See AUTHENTICATION.md. No live test/fake accounts are seeded. |
| users (verification extension) | emailVerified defaults false; nullable emailVerifiedAt; one bounded embedded HMAC challenge, pending-context hash/expiry and per-day verification/send counters; emailVerified index | Atomic consumption/activation/session creation prevents concurrent reuse. No user TTL index. Verification internals are never serialized; verified email is required by normal auth middleware. Legacy missing flag is unverified. |
| email_send_budgets | unique UTC-day _id, attempted-send count, expiresAt with three-day TTL | One technical collection for a durable global budget, no recipient/user/code data. Conditional increments prevent exceeding configured daily allowance; failed/uncertain sends consume budget conservatively. |
| recipes | unique recipeId; nullable ownerId; localized/user title; origin; separate testing status; component quantities; derived total grams; prediction/cost estimates; instructions; pairings; experimentIds; version; owner/status/component indexes | Stable product/ingredient references must exist. Supporting ingredients must be verified and active. Owner, when present, must exist. Null owner supports curated/project recipes without inventing guest accounts; future write handlers must enforce ownership. |
| experiments | unique experimentId; date; exact components/grams; procedure; media/images; actual observations/measurements; pre-test prediction; anonymous sensory evaluations; participant count; sources/verification; verification/date and component indexes | Referenced components must exist. Verified records require recorded actual evidence and sources. Once saved as verified, evidence is immutable; corrections use a new experiment ID. No real experiments or tasting data are seeded. |

Recipe origins are `user-created`, `ai-generated`, `experiment-based`. Testing status is independently `untested` or `lab-tested`; AI origin never upgrades it. Lab-tested requires a referenced **verified experiment with identical ingredient IDs and gram quantities**. Changing quantities invalidates that claim. Experiment-based origin requires an experiment reference. Version starts at 1; a full edit/version-history workflow remains future work.

## Measurements versus estimates
- All recipe/experiment ingredient quantities are positive, finite **grams**; totals are derived from them. No volume-to-mass conversion is guessed.
- Sensory profiles are tagged `estimate` or `human-rating`; sweetness, saltiness, sourness, spiciness and creaminess use documented 0–10 intensity scales (0 none, 10 highest intensity). Human overall acceptance uses 0 least accepted, 10 most accepted; texture is an observation in words. Scores remain nullable. These are application rating conventions, not scientific calibration or manufacturer data.
- Human evaluations use anonymous participant codes; counts must match distinct evaluations. No participant identities or invented evaluations are stored by the seed.
- Physical pH has a separate `value`, `unit: pH`, method, source and measurement timestamp (application range 0–14). **Sensory sourness is never converted into pH.** Physical CIELAB color has L/a/b, instrument, illuminant, source and timestamp. Estimated recipe color is a separate hex value in a tagged prediction.
- Physical measurements record value, unit, method and timestamp. Texture records distinguish observation from estimate. Predictions carry a capture time before the experiment; nested flavor estimates cannot be recorded after prediction capture.
- Nutrition has an explicit 100 g basis and nutrient values/units (g, mg, kcal or kJ). Price includes nonnegative amount, uppercase currency code, per-package/per-kg basis, source and nullable verification date. Recipe cost is explicitly an estimate with its own source/time.
- Missing data stays null, not zero. Prompt 009.4 adds user-supplied nutrient values in the separate `nutritionData` field, not the shared supporting Ingredient schema or legacy manufacturer-verified `nutrition` field. No formal allergen declarations, prices, sensory scores, pH, physical color or texture measurements are seeded. Empty/unknown allergen data never means allergen-free.

## Explicit, non-destructive seeding

```sh
npm run db:seed
```

The root command builds shared contracts and runs `server/src/scripts/seed.ts`. A missing URI exits nonzero with setup guidance. A failed connection exits with a fixed safe message. A successful run creates required indexes and validates each approved product before an insert-only `$setOnInsert` upsert using its stable productId.

Exactly ten approved identities are seed candidates, all 380 g based on supplied packaging photographs. Repeating the command creates no duplicates. Existing records are left entirely unchanged, including manually verified values and timestamps; unrelated existing records are not deleted. Slug/ID/index conflicts fail safely rather than being merged or deleted. No startup auto-seeding, drop/delete commands, user accounts, recipes, experiments or supporting ingredients are part of this seed. To update existing content later, use a separately reviewed migration/admin workflow; rerunning this insert-only seed is not an update mechanism.

## Test isolation and current verification boundary
Prompt 005.1 also performed the explicitly authorized one-time development cleanup after inspecting exact saucelab/development and references: one legacy unverified account/one embedded session removed, zero verified accounts found, zero recipe/experiment dependencies, zero accounts remained, all ten products preserved. No other collection/database was deleted. Email verification challenges are embedded, so their removal is atomic with their owning account. See [EMAIL_VERIFICATION.md](EMAIL_VERIFICATION.md) for lifecycle and validation; no automatic startup deletion or public reset endpoint exists.
`npm run test:api` runs Node/tsx tests using `mongodb-memory-server-core` and a fresh local MongoDB process/database. It overrides any real URI before importing environment configuration. The first run downloads a free MongoDB binary into ignored `.cache/mongodb-binaries` (large on Windows); normal `npm install` does not download it. Test files use synthetic fixtures clearly marked as tests and a validated, fresh cache directory. No production/Atlas database is tested destructively. The process is stopped and its own data directory is removed after the suite.

Tests cover contracts, actual DB reads, failed connection handling, indexes/duplicates, ten-product seed repeated twice, existing value/record preservation, safe API responses/search/filtering, hash exclusion, active ingredient rules, valid references, recipe evidence, immutable verified experiments and unavailable states. See PROJECT_CONTEXT.md for final executed results. Prompt 005 final results: **14 isolated database/API tests passed**, plus **28 browser tests passed**, root typecheck/lint/build passed and a clean normal development restart/live catalog/auth-page smoke check passed. Auth fixtures used isolated local MongoDB only. Live read-only Atlas product verification is separate evidence recorded above; no model training or real experiment validation is claimed.

## Future AI retrieval
The future server analysis engine should read active catalog products and verified fields through the product service; approved active ingredients through their model; verified experiments and anonymous human evaluations through evidence-aware queries; and lab-tested recipes only after retaining their evidence links. Unknown prices produce an unknown cost, not a free recipe. Queries can use component/status/date indexes for similar real experiments and tested recipes, while a separate provider generates new recipes from validated available references. Estimated profiles, measured values, provenance and experiment snapshots must remain distinguishable in prompts/results. The browser's bundled fallback must never be passed off as live verified DB knowledge. No Gemini client, fake AI output, ML framework or training is implemented.
