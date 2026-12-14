# Optimization operation-contract fix

December 14, 2026. No design, consent UI, calculation-engine or animation-controller changes.

## Exact reproduced cause

The genuine Improve Creaminess request was valid: current mixture 72 g, three ingredients, `development.operation: "new-batch"`, `goal: "creamier"`, `targetGrams: 72`, affirmative consent true, prices empty/private. Unlike normal chat, optimization imposes an explicit operation and deterministic goal constraints.

The first real reproduction returned **HTTP 503 `AI_INVALID_RESPONSE`**. A second diagnostic reproduction returned the same error, with the server logging **`Optimization response rejected {"stage":"operation"}`**. That branch is reached when the validated provider operation differs from the requested operation: the model returned `additive` for the requested `new-batch`. The application correctly rejected it rather than applying the wrong workflow.

The generation schema allowed both operations even when one was explicitly requested. System instructions simultaneously told Gemini to follow the supplied operation and to use additive changes for physical improvements. The ambiguous instruction/schema contract let an ordinary “improve” request choose the wrong operation. Session state, consent, quota and request parsing were not the cause of these reproduced optimization failures.

The previously unresolved availability incident is separate: the existing development log contains **`AI_RECOVERY_DIAGNOSTIC {"upstreamStatus":503}`**, establishing an actual upstream Gemini HTTP 503. Its more detailed provider reason was not recorded. There was no evidence of quota 429, credential 401/403 or timeout in the optimization reproductions. Bounded provider 500/503 retry behavior remains unchanged.

## Fix and files

- `server/src/ai/providers/gemini.ts`: generation schema now requires the exact requested operation for development requests. Normal chat retains its existing flexible schema. Added safe server diagnostics containing only HTTP status/attempt or network error code, never bodies, headers, keys or URLs.
- `server/src/ai/providers/geminiInstructions.ts`: explicit operation and target take priority over general physical-improvement guidance. New-batch reformulations and additive-only improvements are distinguished consistently.
- `server/src/ai/engine/assistant.ts`: safe rejection-stage/constraint diagnostics make validation failures distinguishable from provider availability. Validation and calculation rules remain unchanged; no mismatched response is relabelled, repaired or silently applied.
- `server/tests/optimization-contract.test.ts`: actual provider request-builder and server-service path with isolated transport across all four goals at 72 g, cost quotes explicitly synthetic, additive schema preservation, normal-chat preservation and mismatch rejection.
- `tests/optimization-retry.spec.ts`: failed optimization followed by explicit double-click Retry produces exactly one retry with identical payload and one user turn; comparison, confirmed native application and undo are checked.

No frontend implementation, model/key/environment, backend consent/origin guards, database records, calculation formulas, bowl/controllers, other pages or images were modified. No automatic chat replay was added. The logs deliberately omit private culinary context and price data.

## Genuine verification

The owner specified 72 g/three ingredients but not their identities or proportions. An isolated guest Lab draft used **36 g mayonnaise + 24 g hot chili + 12 g ketchup**, preserving that exact 72 g/three-ingredient reproduction. No private saved recipe or account was edited.

After the fix, one genuine creaminess optimization returned **HTTP 200** and a validated `new-batch` recipe: **48 g mayonnaise + 16 g hot chili + 8 g ketchup = 72 g**. The existing deterministic engine found **no constraint issues** and estimated creaminess rose from **4.667 to 6.111 / 10**. These are provisional engine estimates, not measured taste results. The actual comparison rendered, confirmation appeared, and the original native pouring flow applied the exact returned entries to the bowl. The visit-local persisted draft was checked against the proposal; no recipe was permanently saved.

There were three genuine optimization submissions in this investigation: two pre-fix validation failures and one post-fix success. No response was mocked or substituted in those runs. All other regressions use isolated/mocked provider transport to preserve quota. All four goals are tested through the real request-builder/service/engine pipeline with mocked generation; only creaminess was genuinely generated. Reduce Cost uses synthetic quotes solely in tests; no missing live prices or savings were invented.

Persistent evidence: [first HTTP failure](optimization-recovery/reproduction.json), [diagnosed failure](optimization-recovery/diagnosed.json), [genuine successful request/response, engine evaluation and applied draft](optimization-recovery/fixed.json), [actual comparison screenshot](optimization-recovery/fixed-comparison.png), [actual applied bowl](optimization-recovery/fixed-applied.png).

Root typecheck and zero-warning lint passed. **22 focused provider/development/operation-contract tests passed**. Final build/browser regression results are recorded below after completion. Both development services remain running on 5173/5000. No real email, live database write, paid service, dependency or next-task work occurred.

Final production build passed. Browser run `npx playwright test tests/optimization-retry.spec.ts tests/smart-optimization.spec.ts --workers=1` passed **11/12**; the Turkish signed-in case hit the existing five-second welcome expectation while the page was still showing its localized lazy-route loading status, before any chat submission. Its unchanged targeted rerun passed **1/1** in 10.2 seconds. Thus all **12 distinct focused browser cases** have passing coverage across these runs; the initial run is not represented as a clean 12/12. No UI/product change or weakened assertion was introduced for that timing failure.

The browser coverage includes all four goal selections/custom requests, honest missing-price handling, separate price sharing, engine-derived comparisons, application/undo/redo, retry duplicate prevention and EN/AR/TR guest/account consent. [Protection audit](optimization-recovery/protection.json) confirms shared engines, environment and artwork unchanged; only the three listed backend source files differ within backend source. [Runtime probes](optimization-recovery/runtime.json) show both services' direct/proxied health, readiness and configured original model returning 200.
