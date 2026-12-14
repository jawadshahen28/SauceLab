# Email verification and Brevo

Prompt 005.1 makes email verification mandatory before a normal SauceLab session. Guest browsing stays public. The existing Argon2id, JWT cookies, CSRF/origin checks, session revocation, account types and profile operations are preserved. No password recovery, Gemini, marketing subscription or simulator is implemented.

## Configuration

Backend-only environment variables: EMAIL_PROVIDER=brevo, BREVO_API_KEY, BREVO_SENDER_EMAIL, BREVO_SENDER_NAME=SauceLab, EMAIL_VERIFICATION_SECRET, EMAIL_DAILY_LIMIT (default 50, maximum 250), EMAIL_ACCOUNT_DAILY_LIMIT (default 5, maximum 10). Empty provider/key/sender supports catalog-only startup; verification cannot be bypassed when sending is unavailable. A missing independent verification secret disables pending registration/verification, rather than using a weak fallback. Nonempty secrets must be at least 43 characters without whitespace.

The owner configured the Brevo sender/key privately. This task generated a missing EMAIL_VERIFICATION_SECRET from 48 random bytes and wrote only that entry. Existing JWT, MongoDB and Brevo values were checked unchanged; no credential/code was displayed. server/.env remains Git-ignored. Never copy these variables into Vite/public files or chat.

EmailService uses an injectable provider interface; production uses one direct POST to [Brevo's official transactional REST endpoint](https://developers.brevo.com/reference/send-transac-email), with api-key authentication, a four-second timeout, HTML plus plain-text content and no automatic retry. No SDK/dependency or paid provider is added. HTTP 201 means accepted for delivery, not confirmed inbox delivery. Rejections, limits and uncertain transport outcomes are classified without propagating raw provider responses. An uncertain response is never retried automatically; users should check their inbox before explicitly requesting a new code after the cooldown.

## Pending and verified account flows

Registration validates the existing Personal/Restaurant fields, hashes the password, creates a default-unverified User and sends a verification challenge. It returns 202 with a masked destination, delivery state/error, timings and CSRF token, plus a limited-purpose cookie. It never returns an OTP or normal user session. Failed delivery leaves the account pending and recoverable; no activation occurs.

Login always verifies the password first. A verified user receives the existing normal session. An unverified user receives only a new pending context (202); login does not send another email automatically. An existing usable code remains valid and explicit resend is available. Duplicate registration never replaces another user's password/name/business data or sends an unsolicited duplicate email. It returns a generic 409 REGISTRATION_UNAVAILABLE, with a sign-in path for recovery. This still reveals registration availability through status; it does not reveal verification status. Invalid login is generic for unknown and existing addresses, and resend has no public email/user-ID selector.

Pending JWTs use an independent secret, audience saucelab-verification, explicit purpose, issuer, 30-minute expiry and random 256-bit identifier. Their HttpOnly, SameSite=Lax, Path=/ cookie is saucelab_pending in development and __Host-saucelab_pending with Secure in production. Only its hash/expiry is persisted. Password-proven resume rotates that context and clears any legacy unverified normal sessions. Pending cookies cannot authorize profile/password/My Lab or future account features. Normal authorization always requires emailVerified=true in MongoDB, regardless of old token validity.

GET /auth/me returns either normal authenticated data or the limited pending state; no cookie returns 401. GET /auth/pending-verification restores pending state independently. Both are no-store. All pending mutations require the exact configured client Origin, JSON, valid pending cookie and an HMAC CSRF token bound to that pending identifier. Arbitrary frontend user IDs are rejected. Normal JWT secrets/claims and CSRF contexts are separate from pending verification.

## OTP storage and atomic lifecycle

Codes use crypto.randomInt over the full six-digit range, preserve leading zeros as strings and expire after ten minutes. Only an HMAC-SHA-256 digest keyed by EMAIL_VERIFICATION_SECRET and bound to purpose/user/challenge ID is stored. Raw codes exist only in transient server memory and email content. They are not logged, returned or persisted in browser storage. The browser submits the user-entered code over the verification request; the server never supplies a code to frontend developer tooling. Production requires HTTPS.

Verification state is a **bounded embedded challenge on the existing User document**, the secure-equivalent option from the brief. It stores challenge UUID/digest, createdAt/expiresAt/resendAt, attempts, consumedAt and delivery state. User also stores pending context hash/expiry and per-UTC-day counters. Private verification/session/hash fields are stripped from serialization and public DTOs. emailVerified defaults false; emailVerifiedAt is nullable until the atomic successful operation sets it.

Correct verification performs one conditional atomic MongoDB update: pending context must match and be unexpired; challenge ID/expiry/attempt bounds/consumption state must match; user must still be unverified. The same update marks email verified, consumes the challenge, clears pending context, revokes legacy sessions and installs exactly one freshly prepared normal session. Concurrent requests cannot both succeed. No transaction/replica-set assumption or two-collection activation race is needed. Wrong-code comparisons use constant-time HMAC comparison; failed-attempt increments use matching atomic predicates and cannot exceed the challenge bound.

Each challenge allows five failed attempts. Ten failed attempts per account per UTC day remain across resends and password-proven resume. A resend reserves the account slot atomically, enforces a 60-second cooldown, replaces the challenge and invalidates the previous code. Immediate numeric repetition is rejected during generation. Expiration and consumption are checked on every request; TTL cleanup is never trusted for validity.

There is intentionally **no TTL index on users**, because that would delete entire accounts. Embedded expired challenges are bounded to one per user and replaced on resend or removed with an explicitly authorized account deletion. The separate email_send_budgets collection has only UTC-day attempted-send counts and a three-day TTL; it contains no email, code or user identity. Its unique daily key and atomic conditional increment cap application-wide attempts across restarts. Failed/uncertain sends consume budget conservatively.

## Limits and free-tier behavior

- Existing registration, credential and global API limits remain.
- Verification POSTs: 40 per IP per 15 minutes; resends: 10 per IP per hour.
- Per account/normalized email: five sends per UTC day by default, ten wrong attempts per day across regenerated challenges; five attempts per challenge.
- Global application send attempts: 50 per UTC day by default, persisted in MongoDB. This includes the controlled live smoke message.

The default is deliberately below the [currently documented Brevo free allowance](https://help.brevo.com/hc/en-us/articles/208580669-FAQs-What-are-the-limits-of-the-Free-plan), and assumes no exclusive claim on the provider account quota. Other applications may exhaust that allowance earlier. No quota lookup, purchase, plan change, fallback paid provider or blind retry occurs. Provider errors surface as localized pending/failure messages. IP rate-limit stores remain process-local; distributed deployment requires a shared limiter/proxy review. Account/global email budgets are already durable.

## API and frontend

POST /auth/register and POST /auth/login can return pending responses. POST /auth/verify-email accepts only `{code: six-digit-string}`. POST /auth/resend-verification accepts an empty JSON object. DELETE /auth/pending-verification revokes only the pending context/cookie and supports starting a new registration with a different email. It does not mutate an existing email or delete the pending account.

Pending response data: kind=verification_required, maskedEmail, csrfToken, expiresAt, resendAvailableAt, codeExpiresAt, delivery (not_sent/sending/sent/failed/uncertain), nullable deliveryError. Public normal users include emailVerified=true and nullable emailVerifiedAt, without challenge fields. New codes include OTP_INVALID, OTP_EXPIRED, OTP_CONSUMED, OTP_ATTEMPTS_EXCEEDED, VERIFICATION_COOLDOWN, VERIFICATION_DAILY_LIMIT, PENDING_SESSION_INVALID, EMAIL_ALREADY_VERIFIED, VERIFICATION_UNAVAILABLE, EMAIL_UNAVAILABLE, EMAIL_DAILY_LIMIT and EMAIL_DELIVERY_UNCERTAIN.

/verify-email restores pending state securely after refresh, displays only the masked destination, accepts typing/pasting/autofill into one numeric LTR input, preserves leading zeros and normalizes Arabic/Persian digits. Resend countdown, expiration, busy/error/success states and a safe new-registration option are localized in English, Arabic and Turkish. No code/token is stored in localStorage. Guest continuation remains available. Profile displays a subtle verified badge; its email remains read-only. Safe return destinations remain the exact /profile, /settings and /my-lab allowlist.

Emails use text-based SauceLab branding, dark forest/gold/orange styling, prominent code, ten-minute expiry/security notices, plain-text fallback and EN/AR/TR content with RTL Arabic. Essential content needs no image, localhost URL or external asset. No Progress service/partnership claim or marketing subscription is included.

## Authorized development cleanup

December 7, 2026: before deletion, the application was stopped and database name saucelab and development mode were checked. Actual collections were users, products, ingredients, recipes and experiments. Audit found **one legacy unverified account, zero verified accounts, one embedded session, and zero linked recipes/experiments**. The explicitly authorized one-time operation removed that unverified document and its embedded session, leaving **zero accounts**. No separate obsolete challenges existed. All **ten products** remained; no collection/database was dropped and no product/ingredient/recipe/experiment record was deleted. No other database was accessed. Count-only evidence is in ignored .cache/development-account-cleanup-result.json; no private account data was printed. There is no public reset endpoint or startup deletion.

## Validation and live-delivery boundary

Automated suites override live URI, JWT/verification secrets and Brevo settings before backend imports. Tests use fresh loopback MongoDB and an in-memory injected provider, never real email sends/live Atlas test users. Existing tests were updated to complete verification before normal sessions. Final results: **27 API tests and 33 Chromium tests passed**, plus root typecheck, zero-warning lint, production builds, live catalog/public-route/guest-protection smoke checks and EN/AR/TR mobile screenshot review. Detailed evidence is in PROJECT_CONTEXT.md.

The manual script server/src/scripts/testVerificationEmail.ts requires development/saucelab, consumes the durable daily budget, sends only to the configured authorized sender, uses a random code and production template marked as a test, and creates no User. Its ignored attempt ledger prevents accidental repeats. One authorized request was executed after automated checks on December 7, 2026: **Brevo HTTP 201 accepted**, message ID **<redacted-message-id>**. **Inbox delivery is not confirmed.** No test account was created and no OTP/key was printed. Do not rerun merely because inbox arrival is delayed.

Remaining: email ownership changes/recovery, provider webhooks/bounces/inbox confirmation, distributed IP limits and production HTTPS deployment checks. An unfinished registration requires the original password to resume; password recovery is intentionally deferred. No paid services, Gemini or lab simulator are introduced.
