# Prompt 011 — Gemini integration

**Prompt 012 update:** additive improvements, bounded recipe evaluation and restaurant calculations are implemented; see [RECIPE_DEVELOPMENT.md](RECIPE_DEVELOPMENT.md). Historical entries below describe the earlier phase.


Completed December 12, 2026; implementation and live checks began December 11. This supersedes Prompt 010's unconfigured-provider state. Prompt 012 has not been started.

## Delivered behavior

The existing assistant now uses the server-only Gemini Developer API REST adapter through `SauceLabAIProvider`. No SDK/dependency installation was necessary. The selected default and actual live model is **`gemini-3.5-flash-lite`**. `GEMINI_MODEL` can select a reviewed free-tier text model (`gemini-3.5-flash-lite`, `gemini-3.8-flash`, `gemini-3.1-flash-lite`); other models fail closed. There is no model fallback, grounding, tool execution, Vertex integration or billing activation.

Official documentation checked during implementation: [model and structured-output support](https://ai.google.dev/gemini-api/docs/models/gemini-3.5-flash-lite), [free-tier pricing](https://ai.google.dev/gemini-api/docs/pricing#gemini-3.5-flash-lite), [structured output](https://ai.google.dev/gemini-api/docs/structured-output), [GenerateContent REST API](https://ai.google.dev/api/generate-content). Model eligibility does not force Google's project billing tier: the project must remain on the free tier; the API has no per-request free-only switch. No billing settings were changed or independently audited.

The existing drawer supports English, Arabic and Turkish conversations, exact current quantities, recipe proposals, food suggestions and restaurant questions. Server context loads active authoritative Product API data, recomputes the existing analysis and derives account mode from a verified, unrevoked session when present. Only account type is forwarded, never user/account identifiers, email, cookies or profile data. Missing authoritative catalog data fails safely rather than becoming a silent bundled database substitute.

Before sending, users see the Google external-processing/free-tier data-use disclosure and must explicitly agree. Automatic purchase quotes and target budget are excluded by default; a separate opt-in enables them. Changing that choice clears conversation and retry state to avoid resending previously shared data. The server rejects purchase payloads without permission and configured requests without processing consent. User-entered free text can itself contain private information; the disclosure asks users to keep it out of chat. No automatic ingredient/edit/mixing action calls Gemini.

System instructions distinguish a new-batch reformulation from improving an already mixed physical sauce. Recipe proposals are new-batch digital drafts; real blended ingredients cannot be removed. Existing recipe cards and deterministic engines remain authoritative. All applications, including an empty bowl, now require a confirmation dialog. Original sequential pouring, cancellation, exactly-once acceptance, history and draft persistence remain unchanged.

## Validation and reliability

- Gemini receives JSON shape/enums derived from the existing proposal schema. Excessive decoder constraints caused real schema rejection; generation omits length/range constraints while the existing strict server Zod validation still enforces every limit, ID, quantity, precision, duplicate and total.
- Structured analysis fields and unsupported actions are rejected. Conservative narrative checks also reject explicit numeric nutrition/price claims and selected unsupported allergen guarantees in supported languages. They are not a complete semantic truth verifier. All output remains untrusted, AI-generated and untested; free-form text is rendered as text, never executed.
- Bounds: 2,000-character message, 16 historical turns/16,000 historical characters, 4,096 output tokens, bounded context/response bytes, 15-second provider attempt, 35-second server deadline and 40-second client deadline.
- One retry is allowed only for explicit HTTP 500/503 with short retry delay. There are no blind network, timeout, authentication, model or quota retries and no fabricated fallback replies.
- Five chat requests/minute per IP, at most two active requests, duplicate in-flight rejection and a conservative 50 configured requests/day/process cap. With the one permitted retry this allows at most 100 generation attempts/day/process. This in-memory cap resets on restart and is not a durable multi-instance billing control.
- Missing key, invalid key, unsupported model, quota/429, timeout, network, invalid response and catalog-context failures have safe localized messages. Upstream error bodies and credentials are not returned or logged by application code. New Chat and consent revocation cancel pending work; response disconnect aborts provider work.

## Actual live results

No further live Gemini requests were made during the final continuation.

Two English generations succeeded with validated 100 g recipes. The first used 80 g mayonnaise + 20 g hot chili. The final captured proposal used **70 g Real Mayonnaise + 30 g Mexicano Flavor**, exactly **100 g**, using valid catalog IDs. Its existing card rendered Preview/Compare; explicit confirmation triggered native animated pours. Stored entries matched the proposal exactly, total was 100 g, and one undo checkpoint restored the empty draft; redo restored 100 g. Captured phases include moving, tilting, pouring, settling and returning.

One genuine Arabic follow-up succeeded with a mixed 100 g context and the two genuine English turns. It explained ingredient choices, suggested foods and explicitly recommended additions without removing already blended ingredients. Because the prior capture browser had closed, the isolated Arabic driver carried those saved English turns into its actual request; no provider response was intercepted or fabricated. Turkish support was verified through mocked provider/context and localized browser tests, without consuming another live request.

Earlier non-clean attempts are retained honestly: two live UI attempts returned safe unavailable errors and two direct diagnostic attempts received HTTP 400 for schema constraint-state complexity. Sandbox-blocked diagnostics did not reach Google. A model metadata GET succeeded. After schema compatibility was fixed, two English responses and one Arabic response succeeded. One English capture waited incorrectly for a closed dialog to be visible; a later capture completed application/history but raced Escape during language switching. Arabic verification was completed separately to conserve requests. These are not claimed as a clean single continuous bilingual run.

## Executed checks and evidence

| Check | Result |
| --- | --- |
| Root typecheck | Passed, including client/server/shared and tool/test TypeScript |
| Root lint | Passed, zero warnings |
| Root production build | Passed for all workspaces; completion collected during final continuation |
| Relevant existing/new unit tests | 72/72 passed |
| Isolated assistant/provider/endpoint tests | 17/17 passed |
| Existing focused assistant browser file | 9/9 passed, 2.6 minutes |
| New privacy/error/confirmation browser tests | 2/2 passed, 40.8 seconds |
| Final read-only security/service/engine audit | Passed |

Routine browser tests mock provider status/chat, never use the real key and conserve quota. Failure tests cover missing/invalid key, rejected models, quota, bounded retry, timeout/network, blocked/truncated/malformed/oversized output, code/action rejection, consent, account-mode spoofing, duplicates, concurrency and daily budgets. A preliminary expanded endpoint run was interrupted after an origin-fixture mismatch caused an unbounded test wait; its origin is now explicit and waits bounded. Final 17/17 is the clean result. No unrelated full browser suite was repeated.

Reviewed actual desktop preview/application and Arabic desktop/mobile screenshots. The final audit matched displayed flavor scores to the existing engine for the genuine proposal, retained unknown/partial data, and confirmed manual mixing kept exactly 100 g with zero AI POSTs. It checked 135 protected files with no changes, including approved public assets, Home/Products source, bowl geometry/renderers/controllers, mixture provider, shared analysis formulas, auth, server models/services/middleware and Brevo. A private exact-key scan of 216 frontend source/build files found zero occurrences. The key was never printed or included in a browser variable. The owner saved it privately; the agent made no edits to actual `server/.env`.

Evidence under `test-results/gemini-011/`: `english-first.json`, `english.json`, `arabic.json`, `arabic-results.json`, `english-application-attempt.json`, `frames.json`, `calculated-analysis.json`, `audit.json`, `english-preview.png`, `applied.png`, `arabic-conversation.png`, `arabic-mobile.png`, `final-lab.png` and actual capture videos in `video/`. Prior harness failures remain recorded rather than overwritten as passing runs.

Final frontend, direct/proxied exact health, readiness and AI status return 200. Public products report ten unique MongoDB products; this is a read-only API observation, not a raw record audit. The API briefly restarted around the final build/audit; its original watcher recovered, and the redundant startup attempt was stopped. Both development services remain running on **5173/5000**.

## File inventory and remaining scope

Added `server/src/ai/providers/gemini.ts`, `geminiInstructions.ts`, `server/src/ai/engine/context.ts`, `server/tests/gemini.test.ts`, `tests/gemini.spec.ts` and this report.

Updated provider types/errors/service, assistant controller/router, Gemini environment validation and `.env.example`; shared assistant consent/mixing-state contracts; drawer/chat error handling/client timeout/scoped assistant CSS and EN/AR/TR strings. Updated existing assistant fixtures/tests for explicit consent, private price defaults, universal application confirmation and mocked routine calls. Documentation changes include `AGENTS.md`, `PROJECT_CONTEXT.md` and the supersession note in `UNIFIED_ASSISTANT.md`. Detailed baseline changed-file inventory is in `audit.json`.

No actual environment, authentication, Brevo, live MongoDB records, artwork, bowl coordinates, animation controllers, calculation formulas, Home/Products design, dependencies, LAN/firewall, deployment or paid services were modified. Conversations/prices remain visit-local. Proposals remain untested; missing labels/allergen evidence/costs remain unknown. Provider quotas and availability can change. Permanent recipes, a commercial optimizer, durable distributed AI budgets and Prompt 012 remain outside this task.
