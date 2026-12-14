# Assistant recovery after API interruption

Later investigation: [the optimization-contract fix](OPTIMIZATION_FAILURE_FIX.md) reproduced a separate operation mismatch (`AI_INVALID_RESPONSE`) and found the earlier sanitized upstream diagnostic identifying Gemini HTTP 503. See that report for the newer, genuine optimization/application evidence; the chronology below records what was known during the earlier readiness repair.

December 14, 2026. This fix retains direct chat access and inline privacy disclosure.

## Reproduced failure and cause

The running browser received **HTTP 502** for `/api/ai/status`, `/api/auth/me` and `/api/products`. Vite's existing development log records `ECONNREFUSED 127.0.0.1:5000` while the API watcher restarted after shared output changes. The browser retained its failed readiness/session state after the backend became healthy.

Two frontend gaps combined: `useAssistantChat` checked status only once per drawer opening; the recent consent scope correctly required a resolved session, but a failed session restore stayed in `error`, leaving the scope null. Submission then safely returned without sending. Thus a transient API interruption could leave the visible composer apparently unusable. This is the startup/recovery defect reproduced and fixed in this investigation; historical failed chat responses from the owner's existing browser were not available. A separate intermittent generated-request failure was also observed below, so the recovery defect is not presented as the proven cause of every reported failure.

After recovery, a fresh real browser submission of `بدي صوص مشاوي` already returned **HTTP 200**, proving the current payload, origin checks, provider configuration and genuine connectivity worked. That diagnostic response contained a validated 100 g recipe using 85 g barbecue, 10 g honey and 5 g garlic powder. No interception or replacement was used. `/api/ai/status` returned configured `gemini-3.5-flash-lite`, and both direct and proxied health/readiness were 200. Guest `/api/auth/me` 401 is expected, not a failed chat authorization. No real chat HTTP 400/401/403/429/500 was observed. The first opening/diagnostic results were observed in tool output; Playwright's output cleanup removed those initial temporary files, so they are described here rather than claimed as preserved raw captures.

## Change

- `client/src/features/assistant/useAssistantChat.ts`: bounded 1/2/4-second rechecks of the **read-only status endpoint** after network or HTTP 500/502/503/504 failures. Closing cancels pending checks. HTTP 401/403/429 are not retried. Chat requests are never automatically replayed by this recovery.
- `client/src/features/assistant/AssistantDrawer.tsx`: when status recovers, retry failed session/catalog loads using their existing read-only loaders, at most three times per opening. Identity is never assumed, consent is never automatically granted, and stored messages are never sent. Private-data sharing remains separate.
- `tests/assistant-recovery.spec.ts`: reproduce proxy startup failures and verify recovery, zero automatic consent/messages, one explicit valid submission, and no retries of status authorization/quota rejections.

No backend, origin/consent validation, API key/environment, model/provider configuration, optimization, artwork/layout/controller/engine or other-page implementation changed.

## Verification

Root typecheck and zero-warning lint passed. The 25 focused isolated assistant/provider/unit checks passed, covering malformed requests, origins, consent before provider work, private-price opt-in, real HTTP error mappings, quota, duplicate/concurrency guards, output validation and sanitized failures. Provider transports were mocked for these checks. Build, browser recovery checks and the final post-fix genuine Arabic result are recorded below once complete.

Production builds passed. Final browser run: **17/17 passed in 2.5 minutes**, using `npx playwright test tests/assistant-recovery.spec.ts tests/smart-optimization.spec.ts tests/gemini.spec.ts --workers=1`. Four new recovery/status-rejection checks passed alongside existing privacy, EN/AR/TR signed-in/mobile, scoped consent, all optimization goals and confirmed additive application/undo/redo checks. These regressions mock generation; real validation below does not.

## Genuine request attempts and remaining uncertainty

Three real browser submissions were made during diagnosis/validation: initial diagnostic HTTP 200; first post-build validation HTTP **503 `AI_UNAVAILABLE`**; next validation HTTP **200**. Every request carried valid `externalProcessingConsent: true`, no purchase data, and no development constraints. The 503 therefore was not a missing-consent/schema/origin rejection. Existing provider code sanitizes network errors and most upstream HTTP failures into this code; the exact underlying network/upstream reason for that isolated 503 is not available in the existing logs. Temporary safe status/error-code diagnostics were added, but the next request succeeded and produced no failure diagnostic. That instrumentation was removed; the provider source matches its original protected hash exactly. No blind automatic chat retry was added, and no claim is made that intermittent upstream availability has been eliminated.

The final real `بدي صوص مشاوي` request returned a validated Arabic answer and **100 g** recipe: **85 g barbecue, 7 g honey, 4 g garlic powder, 4 g black pepper**. Its catalog IDs, quantities, envelope and proposal passed the actual shared validators, and the assistant rendered the response. Evidence: [actual request summary and response](ai-recovery/arabic-live.json), [actual running Arabic interface](ai-recovery/arabic-live.png). These artifacts are outside Playwright's cleared output directory. The response is generated and untested culinary advice; no application or save was performed.

Final direct/proxied health, readiness and AI status are all 200, with connected MongoDB and the original model. Both development servers remain running. Source-hash verification confirms backend/provider/environment and shared engines unchanged. The fix changes only the two assistant source files above plus the new regression file and documentation/state notes. No API key was printed, edited or copied to client code; no live account/database write or real email occurred.

The backend's status endpoint describes configuration, not an active Gemini generation probe. This fix does not conceal provider outages or retry rejected/generated messages. A new generation still requires an intentional submission; authorization remains fail-closed when identity cannot be resolved.
