# Temporary Cloudflare Tunnel refresh - December 14, 2026

Current public demo: https://beautiful-dates-mind-coal.trycloudflare.com

This entry supersedes the historical tunnel URLs below. Only client/vite.config.ts and server/src/config/origin.ts change runtime configuration: Vite has one explicit tunnel hostname, and the backend trusts only its exact HTTPS origin in development. The focused server/tests/tunnel.test.ts fixture uses the new origin and explicitly rejects the retired hostname. Existing localhost/IP access, loopback API proxy, production origins, host-only HttpOnly/SameSite cookies, production Secure behavior, CSRF, session revocation, email verification, rate limits and untrusted-proxy policy are preserved. No wildcard hosts or CORS permissions were added.

## Executed checks

- Root npm run typecheck, npm run lint (zero warnings), npm run build: passed.
- From server: node --import tsx --test tests/tunnel.test.ts tests/auth.test.ts: 12/12 passed. Successful registration, verification, login, protected session access, missing-CSRF rejection, logout and revocation use temporary loopback MongoDB, generated test secrets and a fake email provider. No live account or email is used.
- npx playwright test tests/foundation.spec.ts --grep 'API contract|home, clean public|offline and invalid' --workers=1: 3/3 passed, covering proxy/security/error responses, EN/AR/TR persistence and Arabic RTL, and unavailable/invalid backend recovery.
- Direct API, local Vite proxy and public HTTPS: exact health JSON, readiness, catalog and AI status all return 200; MongoDB is connected, the catalog contains ten unique products, and guest /api/auth/me returns 401.
- Exact credentialed auth preflights return 204. Invalid login/register/chat bodies return their expected 400 validation errors without writing live records, sending email or invoking Gemini.
- Public API requests with the retired, unrelated, child-subdomain and HTTP origins return 403 without CORS permission. Raw loopback Vite Host checks accept the new hostname (200) and reject the retired, unrelated and child hostnames (403). Isolated tests additionally cover suffix attacks, cross-site mutations and production exclusion.
- Local and public Chromium smoke: ten product cards, login/register forms, assistant drawer with external consent unchecked, same-origin API requests, credentialed health 200, connected ws/wss and no page errors. Zero generation requests were submitted.
- A 401-file baseline of application source, tests, assets, configuration, package files and actual environment files found only the two allowlists and focused tunnel test changed before documentation updates. No website source, design, functionality, assets, dependencies or actual environment files changed.

Evidence: test-results/tunnel-refresh-2026-12-14/results.json and local/public product/assistant screenshots. The ignored smoke script, source baseline and development logs are in .cache/tunnel-refresh-2026-12-14/.

## Runtime and actual attempts

The existing cloudflared process was running when this update began and was never stopped or restarted; its PID and start time remained unchanged. Both development services were stopped. The first development launch provided local health but database readiness returned 503; sandbox access to the public URL was denied with EACCES. The first full smoke stopped at that readiness assertion and is not counted as a pass. Only the development process tree started during this task was then restarted with network access. MongoDB readiness recovered, and the final complete local/public smoke passed. Vite remains on 5173 and the API on 5000, with the root development command running in the background.

Authentication success was verified in isolation, while live public checks covered routing/forms and guest authorization. AI status reports the configured Gemini provider; no upstream generation was attempted. No live database/account/recipe write, real email, credential edit, paid service, deployment or new tunnel was involved. Cloudflare visitors still share the existing proxy rate-limit bucket; forwarding-header trust was not broadened. Sign in again on the new hostname because browser cookies are host-specific.

If the tunnel hostname changes, replace both exact allowlist entries and the focused test fixture. Keep the current Cloudflare process forwarding to the existing Vite service.

---

# Temporary Cloudflare Tunnel refresh ? December 12, 2026

Public demo: https://lifetime-residential-governance-substantial.trycloudflare.com

The old Quick Tunnel hostname was replaced in client/vite.config.ts and server/src/config/origin.ts. The current exact hostname is the only explicitly allowed tunnel host. The corresponding server/tests/tunnel.test.ts expectations were updated and an isolated successful registration/verification/login/session/CSRF/logout lifecycle was added.

Vite remains bound to 0.0.0.0:5173 with strictPort and the existing relative /api proxy to 127.0.0.1:5000. Built-in localhost and IP access remain available. The new HTTPS origin is trusted only in development; production does not gain this exception. Cookies remain HttpOnly, SameSite=Lax and host-only, with existing production Secure behavior. Sign in again on the new hostname because old-host and localhost cookies are separate.

## Executed checks

- Root npm run typecheck, npm run lint (zero warnings), npm run build: passed.
- From server: node --import tsx --test tests/tunnel.test.ts tests/auth.test.ts: 12/12 passed. Successful authentication uses temporary isolated MongoDB and a fake email service, never live accounts or messages.
- Local and public health/readiness/catalog/status: 200; exact health contract, connected MongoDB and ten products. Guest session: expected 401. Invalid login/register/chat payloads: expected 400 before live writes, email or provider calls.
- Exact credentialed backend preflight: 204. Untrusted origin: 403. New Vite Host: 200; old and unrelated hosts: 403. LAN health: 200.
- Chromium on localhost and public HTTPS: ten product cards, login/register inputs, 5 g guest pour, assistant drawer with consent unchecked, reset, no page errors and connected ws/wss. Zero generated chat requests.
- Public responses and loaded text/JS/JSON scanned privately against actual configured credential values: no matches. /.env and /server/.env return the SPA fallback without credential keys; direct filesystem access to server/.env is denied with 403. No exposed credentials requiring rotation were detected in these checks.
- 320 baseline source/asset/config/environment/package files audited: only client/vite.config.ts and server/src/config/origin.ts changed. The test and documentation changes are additional. Protected features, artwork, formulas, animations, actual environment and live database records were not modified.

Evidence: test-results/tunnel-refresh/results.json and local/public products and Lab-assistant PNG screenshots. Public Lab screenshot was visually inspected.

## Runtime and limits

Both development services were stopped when this task began. Root npm run dev was started; Vite 5173 and API 5000 are now running with MongoDB connected. The existing cloudflared process was left untouched. An API watcher reload after the invalid-payload probes cleared their in-memory rate counters for the demonstration.

Express reports ERR_ERL_UNEXPECTED_X_FORWARDED_FOR because Cloudflare supplies forwarding headers while Express retains its existing untrusted-proxy policy. Requests succeed, but remote visitors share the proxy IP rate-limit bucket and may receive 429 during a busy demo. No broad trust-proxy setting or rate-limit weakening was introduced. This is the remaining demonstration limitation.

Real public account creation/login was not performed, because it would modify live MongoDB/session records; the full successful lifecycle and CSRF rejection/revocation were tested in isolation with the exact tunnel Origin. Assistant readiness and routing were checked without consuming Gemini generation quota. No paid service, deployment, account privilege grant or Prompt 015 work occurred.

Earlier smoke attempts corrected test-only assumptions about Vite preflight handling, Node fetch Host overrides and the existing Reset Lab accessible name. The final full smoke passed; earlier attempts are not claimed as clean runs.

If the Quick Tunnel hostname changes again, update both exact allowlists and the focused tunnel test. Do not allow all trycloudflare.com hosts or unrestricted origins.
