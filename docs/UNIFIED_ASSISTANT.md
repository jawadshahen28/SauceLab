# Prompt 010 — unified Interactive Lab and assistant

**Prompt 012 update:** additive improvements, bounded recipe evaluation and restaurant calculations are implemented; see [RECIPE_DEVELOPMENT.md](RECIPE_DEVELOPMENT.md). Historical entries below describe the earlier phase.


**Superseded provider status:** Prompt 011 now connects Gemini with consent and reliability protection. See [GEMINI_INTEGRATION.md](GEMINI_INTEGRATION.md) for current behavior, tests and limitations. The entries below record Prompt 010 at completion.

Implemented December 11, 2026. This supersedes the disabled AI Helper and separate AI Recipes screen described by Prompt 009.5. The approved Lab design and its photographic bowl remain intact.

## Working behavior

- Manual selection, measured additions, original pouring/mixing, edits, reset, history, suggested foods and deterministic analysis remain the default. Ingredient edits and mixing never send AI requests.
- The green **Chat with SauceLab AI** button opens a 448 px desktop overlay; at 650 px and below it is a full-screen panel. Opening it does not resize the workspace, change bowl coordinates, or rewrite the draft. Escape/Close restores focus. Native modal semantics and explicit Tab/Shift+Tab wrapping support keyboard use.
- Conversation history, free-form composer, six starters, Send, New Chat, loading, localized errors and Retry are implemented. Closing/reopening preserves visit-local conversation; New Chat aborts pending work and ignores late replies. History is bounded to 40 displayed turns, with at most 16/16,000 characters sent as context. Conversation is not persisted or saved to MongoDB.
- EN/AR/TR strings and Arabic RTL are complete. The desktop drawer stays physically on the right as requested; its contents follow the selected writing direction.
- `/recipes` redirects to `/lab?assistant=chat`. The Home AI feature links there directly. Main/footer navigation now derives from the requested five items; About Progress remains available in the footer.
- Restaurant planning accepts optional budget/currency, serving weight, target batch weight and desired servings. Existing visit-local purchase quotes feed both manual analysis and proposal analysis. Planning goals do not alter draft quantities or create a new scaling/cost engine.

## Context and provider boundary

`shared/src/assistant.ts` defines strict, bounded request/reply/proposal contracts and `buildAssistantContext`. Its explicit whitelist contains current ingredient identities/grams, actual total, active catalog culinary data, proposed supporting ingredients, existing flavor/nutrition/allergen analysis and uncertainty, user-entered prices, language, account mode and optional restaurant goals. No profile, email, password, session, CSRF secret or environment object is copied automatically. Free-form user text is sent only after an explicit Send.

The browser builds a context snapshot using current catalog and analysis settings. The HTTP request sends bounded identities, quantities, prices and preferences rather than trusting a client-supplied catalog or analysis. A future configured service must supply an authoritative server context factory and derive account mode from the server-checked identity. The current unavailable endpoint does not use client account mode for authorization or enable paid/privileged features.

The future server integration boundary is:

```ts
interface SauceLabAIProvider {
  readonly id: string;
  readonly configured: boolean;
  respond(
    input: { request: AssistantRequest; context: AssistantContext },
    signal: AbortSignal
  ): Promise<unknown>;
}
```

`createAssistantService(provider, contextFactory)` requires both a configured provider and trusted context factory before reporting readiness. It validates untrusted structured output against actual available identities. Gemini can later implement this interface behind the existing service/controller boundary; no Gemini SDK, connection, key request or environment change was added.

Current real API behavior:

- `GET /api/ai/status`: 200, no-store, `{ "data": { "configured": false, "provider": null } }`.
- `POST /api/ai/chat`: strict validation, trusted mutation Origin/JSON guard, existing global payload/rate protection plus 12 requests/minute; valid requests return 503 `AI_NOT_CONFIGURED`, no-store, without cookies or database/provider access.
- Requests have a 20-second client timeout; the server passes a 15-second abort signal. Errors expose safe machine codes mapped to localized UI text.

There are no production canned replies or fixture imports. Provider-ready means contracts, context, rendering and application workflows are ready; actual AI generation is intentionally unavailable.

## Recipe proposals and application

Proposals contain a bounded ID, name, description, real ingredient IDs, exact grams, declared total and preparation steps. Preview and Compare calculate all sensory, nutrition, allergen evidence and costs with the existing shared engines. Unknown/partial values and unverified label evidence remain explicit. Extra provider fields such as numeric nutrition/cost/scores or a `labTested` flag are rejected. Proposal cards carry the **AI-generated, untested** label; free-form provider prose is not treated as experimental evidence.

Before applying, validation checks active identities, unique entries, hundredth-gram precision, existing per-entry/total/count limits and exact declared total. A nonempty bowl requires confirmation. Cancel leaves the original stored draft bytes unchanged. Confirmation captures the draft reference, so a changed draft cannot be silently replaced.

The orchestration hook uses the unchanged `usePouring`/PourController. Each accepted ingredient commits through the existing `addIngredient` validator once, then the queue waits for the native bottle/stream/return animation before starting the next. Browser frames, Finish Pour and animation completion never add grams. Synchronous guards prevent duplicate Apply/confirm submissions. Applying brings the existing workbench into view after the overlay closes.

The application creates one undo checkpoint for the previous recipe. Complete application, partial cancellation, undo/redo and refresh use the existing storage schema. Cancellation stops remaining pours; an already accepted pour finishes with its grams retained. Cancelling before any accepted addition restores the preceding history. Navigation stops the remaining queue immediately, including lazy route transitions. Refresh preserves accepted quantities and their undo checkpoint without resuming an unfinished queue. Existing manual edit/history controls are locked during application and released afterward.

## Changed and added files

| Area | Files |
| --- | --- |
| Shared contracts/context | Added `shared/src/assistant.ts`; exported from `shared/src/index.ts` |
| Assistant UI | Added `client/src/features/assistant/AssistantDrawer.tsx`, `RecipeProposalCard.tsx`, `useAssistantChat.ts`, `dialogKeyboard.ts`, `client/src/services/assistant.ts`, `client/src/styles/assistant.css` |
| Shared visit-local analysis state | Added `client/src/features/lab/analysisContext.ts`, `LabAnalysisProvider.tsx`; lifted existing state/computation from `FlavorAnalysis.tsx` without changing formulas or panel markup |
| Recipe orchestration/history | Added `client/src/features/lab/useRecipeApplication.ts`; extended `mixtureContext.ts` and `MixtureProvider.tsx` with validated application transactions |
| Page/navigation | Updated `InteractiveLabPage.tsx`, `HomePage.tsx` (AI link destination only), `App.tsx`, `lib/navigation.ts` |
| Localization | Added aligned `assistant` keys in `client/src/locales/{en,ar,tr}/translation.json` |
| Server boundary | Added `server/src/ai/providers/types.ts`, `unconfigured.ts`, `server/src/ai/engine/assistant.ts`, `server/src/controllers/assistant.ts`, `server/src/routes/assistant.ts`; mounted in `server/src/routes/index.ts` |
| New tests | `tests/fixtures/assistant.ts`, `tests/unit/assistant.test.ts`, `server/tests/assistant.test.ts`, `tests/assistant.spec.ts` |
| Existing test expectations | Updated assistant availability/navigation expectations in `tests/foundation.spec.ts`, `tests/lab-final.spec.ts`, `tests/mixing.spec.ts`; corrected stale logical bowl coordinates in two `tests/unit/mixing.test.ts` cases |
| Documentation/evidence | This report, `AGENTS.md`, `docs/PROJECT_CONTEXT.md`, and `test-results/assistant-010/` |

No dependencies were installed. Existing uncommitted work was preserved. A pre-task source backup/hash manifest is retained locally under `.cache/prompt010-backup/`; no environment file was included in that backup.

## Executed verification

| Check | Result |
| --- | --- |
| Root `npm run typecheck` | Passed, including shared/client/server and tool/test TypeScript |
| Root `npm run lint` | Passed, zero warnings |
| Root `npm run build` | Passed for all three workspaces |
| Six relevant unit files, including new assistant tests | **72/72 passed**, 4.4 seconds |
| Isolated assistant API tests | **4/4 passed**, 6.7 seconds; credentials overridden before app import, no live DB/email |
| Complete focused assistant browser file | **9/9 passed**, 2.2 minutes |
| Existing focused browser regressions | **8/8 passed**, 2.6 minutes |
| Final application follow-up after workbench visibility improvement | **3/3 passed**, 1.3 minutes |

The browser runs cover 17 distinct focused cases across these runs. The regression selection checks real five-pour 110 g sequences at 1440/390 px, rapid duplicate/Finish/undo/reset behavior, mixing interruption/edit/removal, nutrition/history/reset, unified navigation, matching translation keys, and isolated guest verification/login/account-boundary blend persistence. The isolated account test uses a local temporary MongoDB and injected test email service; it does not send real email or write Atlas.

Assistant checks exercise real manual operation with no chat POST, the real unavailable API/retry, unchanged stored bytes on open/close/cancel, proposal preview and engine calculations, restaurant goals/price context, replacement confirmation, rejected unknown IDs/wrong totals/forged analysis, late reply cancellation, and all native phases for a fixture's 25 → 75 → 95 → 100 g sequence. Applying a four-ingredient proposal adds exactly one undo checkpoint; undo restores the prior 7 g recipe and redo/refresh restore 100 g. Partial cancellation/navigation/refresh retain 25 g without continuing the queue. EN/AR/TR each cover 1440, 1366, 1920, 390 and 320 px widths, direction, modal focus, language persistence, no horizontal overflow, and bowl bounds before/after opening (drift at most 1 CSS px).

Earlier attempts are not counted as clean runs: the first new unit run passed 7/8 and exposed a Zod refinement throwing on invalid quantities; it now returns validation failure. The first assistant browser run passed 4/9 and exposed the currency label, reverse focus wrapping and lazy-navigation queue timing issues, all corrected before the clean 9/9 run. A broader unit attempt passed 70/72 because two old tests still sampled retired logical coordinates; the tests now use the registered stirring ellipse/well, with all movement/containment assertions retained and controller/geometry source unchanged. The first visual audit captured a transient catalog loading banner; the final comparison waits for catalog readiness and fonts.

No unrelated full browser suite was run.

## Visual and protection evidence

Actual screenshots from the running site were reviewed, including desktop drawer, Arabic mobile drawer, proposal comparison, real queue presentation and the final closed Lab. Evidence:

- [Desktop assistant](../test-results/assistant-010/en-1440-drawer.png), [Arabic mobile](../test-results/assistant-010/ar-390-drawer.png), plus EN/AR/TR desktop/mobile captures in the same directory.
- [Fixture comparison](../test-results/assistant-010/comparison-fixture.png), [queue presentation](../test-results/assistant-010/queued-active-pour.png), [cancelled queue](../test-results/assistant-010/queue-cancelled.png), [sampled native animation phases](../test-results/assistant-010/application-frames.json), [fixture application recording](../test-results/assistant-010/application-fixture.webm). Fixture screenshots/video demonstrate test workflows, not actual AI-generated recommendations.
- [Final Lab](../test-results/assistant-010/after-lab.png), before/after Home and Products captures, and [source/service/pixel audit](../test-results/assistant-010/audit.json).

The hash audit checks 131 protected files and reports zero changed: existing public assets, photographic/legacy bowl geometry/renderers, pouring/mixing controllers, shared analysis engines, auth components, server models/configuration/services including Brevo. Other modified baseline files are enumerated in the audit. Home source differs only in its AI link; Products source and existing styles are unchanged. Home/Products body screenshots below the navigation's six-pixel glow strip have **zero differing pixels**. The navigation glow and footer link arrangement/height change as expected when removing the AI Recipes item; no full-page pixel identity is claimed.

Final direct/proxied health contracts are exactly `{ "status": "ok", "service": "SauceLab API" }`. Frontend, readiness and products return 200; the public Product API reports ten unique MongoDB products. These are read-only API observations, not a new raw database-record audit. Both development services remain running at `http://localhost:5173` and `http://localhost:5000`.

## Remaining limitations

Gemini is not connected and no real AI generation is available. Future implementation must provide a server-only adapter, trusted catalog/account context, provider failure handling and validated structured output through the documented interface. Conversation and quotes are visit-local; no permanent recipe saving, new commercial optimizer, production pricing formula, account entitlement or experimental evidence was introduced. Existing missing product labels/allergen/pricing evidence remains unknown. No live MongoDB writes, real emails, environment/auth/Brevo changes, LAN/firewall changes, paid services, deployment or Prompt 011 work occurred.
