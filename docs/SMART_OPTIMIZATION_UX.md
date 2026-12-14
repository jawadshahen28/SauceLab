# Prompt 016.5 — Smart optimization and AI UX

**Later quick fix:** the separate first-use disclosure/Continue screen described below is superseded by [submission-based inline consent](AI_INLINE_CONSENT_FIX.md). The welcome and composer are now available immediately; historical results below describe the original Prompt 016.5 run. Refreshed screenshots show the current nonblocking interface.

December 14, 2026. Scope: the existing assistant drawer and its recipe proposal presentation only.

Optimize now opens four compact goal cards: balance, cost, heat and creaminess. The current mixture summary stays visible; heat has three choices, custom requests are supported, and the original validated optimization/restaurant controls remain under collapsed Advanced Settings. Cost optimization requires actual current ingredient quotes and separate affirmative price-sharing authorization. Missing prices lead to the existing calculator. No request or recipe application happens automatically.

Optimized proposals show six current/proposed flavor bars and available ingredient costs using the existing deterministic engines. The display labels sensory estimates and missing cost coverage. Preview retains the original detailed nutrition/allergen/cost comparison. Apply/Keep reuse existing confirmation, cancellation, sequential pouring and history. Browser checks exercise additive application from 100 g to 130 g, undo to 100 g, and redo to 130 g.

The primary consent checkbox is replaced with first-use Google Gemini disclosure, Continue and Not now. Existing free-tier provider data-use wording is preserved. Explicit approval is stored separately for guests and each account, bound to the relevant EN/AR/TR disclosure text and version. Settings and the compact composer privacy link allow withdrawal. Withdrawal/account changes invalidate requests, retries and pending responses; cross-tab withdrawal is covered. Optional purchase-price authorization remains separate, initially off and visit-local. Conversation messages, prices, credentials and profile information are absent from the consent record. If local storage rejects writes, approval lasts only for the current page session and refresh asks again. Persistence is local to this browser/device, not server synchronized.

## Modified files

Existing application files:

- `client/src/features/assistant/AssistantDrawer.tsx`
- `client/src/features/assistant/RecipeComparison.tsx`
- `client/src/features/assistant/RecipeProposalCard.tsx`
- `client/src/features/assistant/useAssistantChat.ts`
- `client/src/locales/{en,ar,tr}/translation.json` (new `assistant.smart` keys only)

New application files:

- `client/src/features/assistant/SimpleOptimization.tsx`
- `client/src/features/assistant/smart-optimization.css`
- `client/src/features/assistant/useAssistantConsent.ts`

Regression coverage: new `tests/smart-optimization.spec.ts`, `tests/helpers/assistant-consent.ts` and `tests/unit/assistant-consent.test.ts`; existing assistant, assistant-polish, gemini, cost-polish, development and ingredient-assets browser tests updated for the explicit Continue action. Read-only catalog/session fixtures isolate browser tests from live API rate budgets. The earlier Save-disabled assertion was corrected to the existing implemented Save behavior. No Save implementation changed.

## Evidence

- [Protected-file audit](SMART_OPTIMIZATION_PROTECTION.json): 335 baseline files checked, 328 unchanged. Only the seven existing application files listed above differ. All public image assets, backend/shared engines/environment, protected pages/Lab and authentication sources match the baseline.
- [Runtime checks](SMART_OPTIMIZATION_RUNTIME.json): both services return exact health contract, ready 200, ten MongoDB catalog products and configured AI status through both API and Vite proxy. These are read-only probes, not generation calls.
- Root typecheck, zero-warning lint and production builds passed. The last small professional-comparison control was additionally validated by a successful client production build. Final command results are recorded below after the stable browser run.
- 41 focused existing assistant/development/cost/provider/server checks passed with isolated fixtures; the additional consent-version unit test passed. No real provider transport, email or live record write was used.
- EN/AR/TR screenshots at 1440, 768 and 390 px verify RTL, no horizontal document overflow, four goals, scrollable advanced controls and unchanged bowl bounds when opening Optimize.

Screenshots captured from the actual running Vite application with mocked API replies:

- [Desktop optimization](screenshots/smart-optimization/optimization-en-1440.png)
- [Tablet optimization](screenshots/smart-optimization/optimization-en-768.png)
- [Mobile optimization](screenshots/smart-optimization/optimization-en-390.png)
- [Arabic RTL mobile](screenshots/smart-optimization/optimization-ar-390.png)
- [Turkish desktop](screenshots/smart-optimization/optimization-tr-1440.png)
- [First-use disclosure](screenshots/smart-optimization/privacy-en-1440.png)
- [Clean conversation](screenshots/smart-optimization/clean-conversation.png)
- [Calculated before/after comparison](screenshots/smart-optimization/comparison.png)

## Actual attempts and limits

Initial runs exposed stale checkbox/advanced-panel selectors and a preexisting Save-disabled expectation, which were updated to the required behavior. A responsive bowl check initially measured before the trigger's automatic scroll; it now scrolls the trigger into view before comparing bounds. A restaurant details open state was made controlled so returning from the calculator/settings preserves its existing expansion.

A later 27-case run passed 24 and failed three during concurrent shared builds/source updates: focus restoration, reopening restaurant settings and retained optimization/price state. Builds can reload Vite and reset visit-local state. With source stable and builds separated, all three passed in a targeted rerun. The complete stable rerun result is recorded below. Earlier failed attempts are not counted as clean passes.

Final stable browser run: **27/27 passed in 4.7 minutes**, using `npx playwright test tests/smart-optimization.spec.ts tests/assistant-polish.spec.ts tests/gemini.spec.ts tests/cost-polish.spec.ts tests/development.spec.ts --workers=1`. This includes the eight new optimization/privacy cases, existing assistant presentation, calculator, Gemini privacy/failure and native additive development regressions. Screenshots were refreshed by this clean run and inspected, including desktop optimization, privacy, clean conversation, comparison and Arabic mobile.

After that browser run, final root `npm run typecheck`, `npm run lint` (zero warnings) and `npm run build` all exited successfully on the finished source. Builds were kept separate from browser testing to prevent watcher reloads.

Generation was verified only with mocked Gemini responses to preserve quota. No new dependency, provider/model configuration, database/environment change, real email, paid service, deployment or next-prompt work occurred. Both original development servers remain running.
