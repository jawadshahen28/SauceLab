# Accounts and session security

Prompt 005 adds real MongoDB-backed Personal/Restaurant accounts. Prompt 005.1 now requires verified email before a normal session, using Brevo OTP messages and separate pending contexts; see [EMAIL_VERIFICATION.md](EMAIL_VERIFICATION.md). Guests remain unauthenticated and have no database user record. Public marketing, products and the basic Lab preview remain open. Profile (`/profile`), Settings (`/settings`, same editor) and My Lab require a restored, verified session. My Lab remains a future-feature placeholder.

## User data and account types

The existing User model retains stable user IDs, normalized unique emails, names, preferred EN/AR/TR language, timestamps and hidden password hashes. Restaurant accounts require businessName, businessType and country; city is nullable/optional. Personal accounts have null restaurant information. Personal-to-Restaurant upgrades use the authenticated profile operation and the same validation. Restaurant downgrades are rejected. Neither account type grants administrative privileges. No user-supplied IDs, roles, hashes or session lists are accepted by public schemas.

Registration explicitly ensures the unique email index exists, since application startup does not automatically create indexes. Duplicate/racing email inserts return a generic 409 without replacing data or sending unsolicited email; password-proven login resumes pending verification. This requires index permission on the intended database; the seed already creates that index. Profile updates use validated, optimistic-concurrency document saves. Logout uses a narrowly scoped internal atomic `$pull` and version increment to prevent concurrent saves from restoring a revoked session. No uncontrolled request object is passed to MongoDB.

## Passwords

`argon2` hashes with Argon2id, 19,456 KiB memory, two iterations, one lane and independent random salts. This follows the [OWASP minimum Argon2id configuration](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html). New passwords accept 12–128 characters, including Unicode/spaces without trimming or silent truncation, and require matching confirmation. Login accepts existing passwords up to 128 characters. Unknown emails use a dummy Argon2id comparison and the same generic invalid-credentials response. Hashes are excluded from normal queries, model serialization and public DTOs. Passwords/request bodies are never logged.

Password changes require the current password, verified email and a different valid new password. They replace the hash and clear all sessions in one validated save, clear the current cookie and require signing in again on every device. Email verification/delivery are implemented in Prompt 005.1; password recovery and OAuth remain deferred.

## JWT and revocation

`jose` signs HS256 JWTs with explicit issuer/audience, stable user subject, random 256-bit session ID, issued-at and 24-hour expiration. Verification pins the algorithm and checks required claims, issuer, audience and maximum age. The User record holds at most five session-ID SHA-256 hashes with expiry dates; raw JWTs/session IDs are not persisted. Login removes expired entries and evicts the oldest when necessary. Every authenticated request checks the real user and unexpired session hash in MongoDB. Logout removes only the current session; replay fails even before JWT expiry. Concurrent changes can return 409 rather than overwrite each other.

Development cookie: `saucelab_session`; production: `__Host-saucelab_session`. Both are HttpOnly, SameSite=Lax, Path=/, without Domain, with a 24-hour Max-Age. Production adds Secure and requires HTTPS. Logout/password changes clear the same cookie attributes. No refresh token or sliding expiration is implemented. Account responses use Cache-Control: no-store. Frontend session/user/CSRF state lives in memory and restores through GET /api/auth/me. Authentication tokens and passwords never enter localStorage; existing language persistence remains separate.

## CSRF and origins

All account mutations require application/json and an exact Origin matching CLIENT_URL; cross-site Fetch Metadata is rejected. Login/registration use these checks to prevent login CSRF. Authenticated mutations also require X-CSRF-Token. This is an HMAC derived from the verified session ID, server secret and a dedicated context string, returned by login/register/me only to the trusted client. It is retained in memory, compared in constant time and cannot be substituted from another session. Missing/invalid tokens return 403. This combines a session-bound token, exact origins and SameSite cookies; see [OWASP CSRF guidance](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html). CORS allows only the configured client origin, credentials and explicitly allowed headers. CORS is not authorization.

## Limits and availability

The existing global API limiter remains. Login/password credential failures share 15 failed attempts per IP per 15 minutes; successful responses do not count. Registration allows five attempts per IP per hour, and authenticated profile mutations allow 20 per IP per 15 minutes. Limits use process memory: production horizontal scaling needs a shared store and a reviewed trusted-proxy policy. There are no permanent account lockouts. Requests while the DB is unavailable return 503. JWT_SECRET missing disables account endpoints with 503 while public liveness/catalog behavior remains available; a nonempty secret shorter than 43 characters or containing whitespace fails startup by variable name only.

Generate JWT_SECRET from at least 32 cryptographically random bytes and keep it only in server/.env or backend environment. The owner authorized generating a missing value; this task generated 48 random bytes locally without displaying it and preserved every other environment value, including MONGODB_URI. The initial duplicated URI-assignment prefix was not edited by the agent; the owner subsequently corrected it privately. Final plain npm run dev startup connected successfully without process overrides. Never copy credentials to Vite variables, source control or chat. Changing JWT_SECRET invalidates all existing JWTs.

## Frontend and accessibility

Login/Register/Profile use shared localized form controls, visible focus, password visibility toggles, accessible error associations, busy states and responsive logical-direction layouts. Restaurant fields appear only for Restaurant registration/upgrade. The account menu supports keyboard navigation, Escape, outside clicks and focus leaving the menu. Restoration waits before showing protected content; transient restoration failures show retry instead of assuming a guest. Protected redirects accept only the exact /profile, /settings and /my-lab destinations, preventing external redirects.

Successful catalog fetches no longer render a database success banner. Empty/loading/fallback states retain necessary notices and retry; public backend health indicators are removed. Products still come from MongoDB and the offline preview remains explicit on actual failures. Existing Home/Products design and assets are unchanged.

## Verification boundary

`npm run test:api` runs both persistence and authentication suites using fresh isolated loopback MongoDB instances; environment overrides happen before backend imports. Browser auth tests similarly forward all auth/user requests to their own isolated local API. They never create/delete authentication fixtures in live Atlas. Product regression checks retain read-only live access. Final validation: 14 isolated API tests and 28 browser tests passed, root typecheck/lint/build passed, desktop/Arabic mobile screenshots were inspected, and clean normal dev startup/live product retrieval/auth-page smoke checks passed. Details are recorded in PROJECT_CONTEXT.md.

Remaining: secure email changes/recovery, shared IP rate-limit store, production HTTPS/proxy deployment validation, administrative permissions and future recipe/restaurant authorization. Initial email ownership verification is implemented. No saved recipes, Gemini, simulator, payment, subscription or paid service is introduced.
