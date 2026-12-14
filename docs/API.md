# SauceLab API

Base: `http://localhost:5000/api` (development frontend proxies `/api` from port 5173). All successful product responses come from MongoDB and are validated against `@saucelab/shared`. The backend never supplies a static success response when the DB is unavailable.

## Endpoints

| Method/path | Success | Failure/availability |
|---|---|---|
| GET /health | 200 exact `{ "status": "ok", "service": "SauceLab API" }` | Service liveness only, unchanged |
| GET /ready | 200 `{ "status": "ready", "service": "SauceLab API", "database": { "status": "connected" } }` after DB ping | 503 with status not_ready and database status not_configured or disconnected |
| GET /products | 200 `{ "data": [Product…], "meta": { "count": 10, "total": 10, "source": "mongodb" } }` | 400 invalid query; 503 database/data unavailable |
| GET /products/:id | 200 `{ "data": Product, "meta": { "source": "mongodb" } }` | 400 invalid ID; 404 unknown/inactive product when connected; 503 DB/data unavailable |
| POST /analysis/mixture | 200 `{ "data": AnalysisResult }`, including empty mixtures | Guest JSON calculation independent of DB/auth/provider; 400 invalid/unknown identity/limits, 415 non-JSON, 429 abuse limit |

## Flavor analysis

Prompt 009 adds `POST /api/analysis/mixture`. Strict shared input: `{ entries: [{ ingredientId, sourceType, grams }], prices?: [{ ingredientId, sourceType, packagePrice, packageGrams, currency }] }`. `packagePrice` is an exact nonnegative decimal **string**; package grams is a positive two-decimal number; currency must be a supported ISO code. Prices must reference unique submitted ingredient identities. Empty `entries: []` returns an empty analysis, not fabricated zero scores. Existing 0.01–5,000 g per identity, 10,000 g total and 40-entry bounds apply; duplicate identities are rejected. The fixed registry currently recognizes the ten approved product IDs and twelve existing proposed supporting IDs.

Results include model/registry/actual profile versions, canonical entries/total, six sensory dimensions with known-only means, assumption bounds, categories, sourced contributions and real-mass source coverage, dominant notes/distribution, separate chili heat/pungency character, artistic color, illustrative texture, exact cost groups/missing prices, verified manufacturer declarations/unknown identities, future exact-composition evidence matches, methodology and machine-readable limitations. `analysisResponseSchema` validates the envelope for consumers. The optional typed client service uses this decoder; the live Lab runs the exact same shared calculation locally without per-change/frame requests.

400 `VALIDATION_ERROR` covers malformed/invalid quantities/structure, unknown fields and client-supplied trusted profiles/evidence/provenance; 400 `UNKNOWN_INGREDIENT` covers absent source/ID pairs; 415 `JSON_REQUIRED`; 429 `RATE_LIMITED`. Existing safe error middleware, constrained CORS, Helmet and 100 KB body limit apply. Route limit 60/minute/IP sits inside global 120/minute/IP. Responses are `no-store`, with no cookies or DB writes. No CSRF/session is required for this stateless public calculation; account mutation protections are unchanged. Shared pure-engine callers may supply trusted versioned profiles/evidence separately; HTTP clients cannot self-assert verified data.

No live label allergens/prices are fabricated; current default numerical profiles are uncalibrated category heuristics. Complete/incomplete price subtotals are distinct; currencies never combine. See [FLAVOR_ENGINE.md](FLAVOR_ENGINE.md) for full formulas/contracts and [PRODUCT_DATA_COLLECTION.md](PRODUCT_DATA_COLLECTION.md) for the **pending** ten-product back-label requirement.

Final Prompt 009 checks: all **36 isolated API tests** passed, including nine guest analysis cases, strict invalid quantities/IDs/provenance, maximum mass, 0.29 g exact coverage and shared-engine parity. All 54 unit and the complete 71 browser cases passed too, with typecheck/lint/build. Final live direct/proxied health, connected readiness and ten unique approved MongoDB IDs passed; no live writes or real emails occurred. Full commands, prior failure results and fixture-isolation scope are recorded in FLAVOR_ENGINE.md.

An empty connected database legitimately returns data `[]`, count/total `0`. That is not a fallback condition. A valid but unknown ID cannot be classified while the DB is unavailable, so availability takes precedence over 404. Unsupported write routes return 404; no creation, edit or delete endpoint exists. Existing JSON parsing limits, rate limiting, Helmet, exact-origin CORS and safe error middleware remain in place.

## Listing controls
- `q`: optional scalar string, trimmed, maximum 200 characters. Empty means no search.
- `category`: optional scalar code: all, creamy, spicy, ketchup, barbecue, mustard or signature. Default all.
- Search covers all EN/AR/TR names and the brand simultaneously, independent of the UI language. Normalization and literal term matching are shared with the client. Categories combine with search. Category assignments are browsing/editorial choices, not verified sensory profiles.
- Unknown parameters, repeated array parameters, nested/operator objects, invalid categories and oversized input return 400. Raw request objects and user-supplied regex/operators are never forwarded to MongoDB. Only server-built filters are used.
- Results are active catalog records in catalog order, then stable ID order. count is the filtered length; total is the total active catalog length before filters. This ten-product MVP reads the active catalog then filters normalized text in memory. For a large future catalog, add an indexed normalized-search/pagination contract rather than unbounded UI assumptions.

Example:

```text
GET /api/products?q=Ac%C4%B1%20Ket%C3%A7ap&category=spicy
GET /api/products/hot-ketchup
```

## Public Product contract
The DTO includes `id` (stable public productId), `slug`, brand, active catalog flag/order, localized `names`, `descriptions`, `suggestedUses` maps, primary and browsing categories, netWeightGrams, responsive image paths/dimensions, pairing IDs, verification status and source records. `ingredientLabels` and product-only `nutritionData` retain per-field source statuses and unresolved values; the shared legacy `nutrition`, formal allergen declarations, sensory profile, physical pH/color measurements, texture observations and price remain nullable. Prompt 009.4's supplied data and its verification limits are documented in [PRODUCT_NUTRITION.md](PRODUCT_NUTRITION.md). Measurement/estimate types and units are enforced by shared Zod contracts.

MongoDB `_id`, `__v`, private connection information and storage timestamps are not returned. User/recipe/experiment data is not exposed by these routes. Errors never return stack traces or driver error details.

## Error shape

```json
{ "error": { "code": "DATABASE_UNAVAILABLE", "message": "Product database is unavailable" } }
```

Codes include INVALID_QUERY, INVALID_PRODUCT_ID, PRODUCT_NOT_FOUND, DATABASE_UNAVAILABLE, PRODUCT_DATA_UNAVAILABLE, NOT_FOUND, INVALID_JSON and RATE_LIMITED. HTTP status is authoritative. Client UI maps failures to localized state instead of showing raw server messages.

## Frontend integration
`client/src/services/products.ts` uses the existing typed API client plus strict shared response validation. `CatalogProvider` fetches the full API catalog once per application mount/retry, shares it across Home, Products, details, About and Lab, and cancels superseded requests. Search/filtering remains immediate client-side using the same matching function; API filters are also available to other consumers. Details and Lab resolve against the current shared API dataset; a direct single-product fetch helper is available for future consumers.

Successful database loads show no technical success banner. The localized source notice remains for loading, a legitimate empty database and the **explicit bundled offline preview**, with retry. Missing/malformed/unavailable API data uses the shared approved seed as a clearly labeled fallback; it is never represented as a MongoDB response. A successful empty result remains empty. Updated API names/descriptions and provided metadata render across every page; product-specific strings are not silently substituted from old UI resources. Public backend health indicators are removed; health/readiness endpoints remain available.

## Authentication and profile

All account mutations require exact trusted Origin (CLIENT_URL), application/json and the existing CORS/security middleware. Authenticated mutations also require the session-bound X-CSRF-Token returned by login/register/me. Account responses have Cache-Control: no-store. Request fields are strictly whitelisted; unknown/privileged fields fail validation. See [AUTHENTICATION.md](AUTHENTICATION.md) for hashing, JWT verification, cookie attributes, revocation, limits and isolated tests.

| Method/path | Input | Success | Common failures |
|---|---|---|---|
| POST /auth/register | name, email, password, confirmPassword, accountType, preferredLanguage, restaurant | 202 pending-verification response/cookie; no normal session, even on delivery failure | 400 validation, 409 REGISTRATION_UNAVAILABLE (generic), 429 AUTH_RATE_LIMITED, 503 unavailable |
| POST /auth/login | email, password | 200 verified auth response/session cookie; 202 pending-only response for password-proven unverified accounts, without automatic send | 401 INVALID_CREDENTIALS (generic), 429, 503 |
| GET /auth/me | normal or pending cookie | 200 normal auth or limited pending response | 401 missing/invalid session, 409 EMAIL_ALREADY_VERIFIED for stale pending context, 503 |
| POST /auth/logout | session cookie, CSRF header, empty JSON object | 200 success; current session revoked/cookie cleared | 401, 403 CSRF_INVALID, 503 |
| PATCH /users/me | session cookie, CSRF header; name, accountType, preferredLanguage, restaurant | 200 updated auth response | 400 invalid upgrade/downgrade/fields, 401, 403, 409 CONCURRENT_UPDATE, 429, 503 |
| PATCH /users/me/password | session cookie, CSRF header; currentPassword, password, confirmPassword | 200 success; all sessions revoked/cookie cleared | 400 validation, 401 CURRENT_PASSWORD_INVALID or UNAUTHENTICATED, 403, 409, 429, 503 |
| GET /auth/pending-verification | pending cookie | 200 limited pending state | 401 PENDING_SESSION_INVALID, 409 EMAIL_ALREADY_VERIFIED, 503 |
| POST /auth/verify-email | pending cookie/CSRF; code as six-digit string only | 200 verified auth response/normal cookie after atomic consumption | 400 OTP_INVALID/OTP_EXPIRED, 401, 403, 409 OTP_CONSUMED/already verified, 429 OTP_ATTEMPTS_EXCEEDED |
| POST /auth/resend-verification | pending cookie/CSRF; empty JSON object | 200 updated pending state only when accepted for delivery | 401, 403, 429 cooldown/account/global budget, 503 EMAIL_UNAVAILABLE/EMAIL_DELIVERY_UNCERTAIN |
| DELETE /auth/pending-verification | pending cookie/CSRF; empty JSON object | 200 success; pending context revoked/cookie cleared, account/email preserved | 401, 403, 503 |

Auth response: `{ "data": { "user": { "id": "stable-id", "name": "…", "email": "normalized@example.com", "accountType": "personal", "preferredLanguage": "en", "restaurant": null, "emailVerified": true, "emailVerifiedAt": "ISO-timestamp-or-null" }, "csrfToken": "session-bound-token" } }`. Tokens and example emails here are illustrative only. JWTs are returned only in HttpOnly cookies, never in JSON. No password hash, session hashes, challenge/digest/OTP, MongoDB internals or arbitrary user-ID selector is exposed. Success response: `{ "data": { "success": true } }`.

Pending data is strictly limited to kind=verification_required, maskedEmail, pending csrfToken, context expiresAt, resendAvailableAt, nullable codeExpiresAt, delivery state and nullable deliveryError. A 202 registration response is not proof that email was sent: deliveryError and delivery state distinguish accepted, failed and uncertain outcomes. Normal protected operations require database emailVerified=true; pending cookies/legacy unverified normal JWTs cannot authorize them. See [EMAIL_VERIFICATION.md](EMAIL_VERIFICATION.md) for lifecycle, atomicity, budgets, error codes, safe resume and sender integration.

Restaurant information is `{ businessName, businessType, country, city }`; the first three are required nonempty strings and city is nullable. Personal restaurant data must be null. Preferred language is en/ar/tr. New passwords are 12–128 characters and must match confirmation; current/login passwords are bounded to 128. Profile email is displayed, not editable. Personal upgrades require complete business information; Restaurant downgrades and administrative account types are rejected. A password change requires a fresh login afterward. Bad/missing origin returns 403 ORIGIN_NOT_ALLOWED; non-JSON returns 415 JSON_REQUIRED. No registration of permanent guests occurs. Missing JWT_SECRET returns 503 AUTH_UNAVAILABLE; DB failures return safe 503 DATABASE_UNAVAILABLE.

Existing routes, assets, EN/AR/TR, Arabic RTL, and `/lab?product=<stable-id>` remain compatible. The fallback dataset and insert-only seed are the same canonical source; there are no unrelated duplicate product definitions.

## Validation
Prompt 005.1 final results: 27 isolated API tests and 33 browser tests passed, together with typecheck/lint/build, live public-route/guest-protection/catalog checks and EN/AR/TR verification screenshot review. Exactly one separate controlled Brevo request returned 201 accepted; inbox delivery is unconfirmed. Automated verification tests used local MongoDB/injected mail only. See EMAIL_VERIFICATION.md and PROJECT_CONTEXT.md for scope, cleanup counts and remaining limits.
`npm run test:api` performs real reads and seed/idempotence checks against an isolated local MongoDB, never a configured production URI. `npm run test:e2e` covers the existing UI and explicit frontend fallback/loading/retry/empty/malformed cases. Browser API fixtures are synthetic test intercepts, not claims of live Atlas retrieval. The test runner waits for API liveness after build/startup; DB readiness is deliberately not required for credential-free browser tests. Prompt 005 final results: 14 isolated database/API tests and 28 browser tests passed, along with typecheck/lint/build. A final clean development restart verified live Atlas readiness, ten-product retrieval, expected guest /auth/me 401 and clean localized auth pages. Auth writes were tested only against isolated local MongoDB; details are recorded in PROJECT_CONTEXT.md.
