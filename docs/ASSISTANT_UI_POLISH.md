# Prompt 012.1 — conversational assistant polish

December 12, 2026. This updates the existing assistant presentation and preserves the Prompt 011/012 integration.

The 464 px desktop overlay has a compact branded header, configuration/error status, New Chat and Close controls, and an expandable current-mixture summary. Mobile uses the full available viewport, including visualViewport height/offset updates. Opening it leaves the bowl's measured position and dimensions unchanged.

The empty conversation shows an emerald laboratory illustration and four localized suggestion cards. Messages replace that welcome state after the first submission. The growing composer stays outside the scrolling conversation; Enter sends, Shift+Enter inserts a newline, and IME composition is respected. Loading uses a typing indicator; responses remain the existing validated complete JSON responses, without simulated streaming.

Recipe cards expose approved ingredient thumbnails, exact quantities, total weight, existing heuristic analysis and available cost information. Preview, comparison, confirmation, application, continuing the conversation and keeping the current recipe remain available. Advanced optimization and restaurant inputs are in a contextual panel; production results expand into the existing calculator.

External-processing disclosure and unchecked consent remain visible before the first request. Approved consent collapses into the accessible Privacy & consent disclosure; reviewing and withdrawing it clears pending chat/history through the existing controller. Purchase-price sharing remains a separate unchecked opt-in. The header's ready wording explicitly means Gemini is configured; it is not a live provider health probe. Provider failures use the existing localized error workflow.

## Scope and audit

Application edits are limited to AssistantDrawer.tsx, RecipeProposalCard.tsx, dialogKeyboard.ts, assistant.css, and new assistant.polish translation keys in EN/AR/TR. The keyboard helper excludes inert panel backgrounds. Existing locale content is unchanged. Assistant/Gemini browser tests were adapted to the new accessible controls; assistant-polish.spec.ts adds focused mocked coverage.

The baseline SHA-256 audit reports zero protected changes: backend/provider/system instructions/validation, shared engines, authentication, laboratory controllers/geometry/calculators, Home, Products, and public images remain identical. The actual server/.env fingerprint is unchanged; credentials are never copied into evidence. No dependency changes, live Gemini requests, database writes, real emails, or paid services were used.

## Visual evidence

Reviewed actual browser captures with mocked status/replies:

- [English welcome](../test-results/assistant-0121/empty-en.png)
- [Arabic RTL welcome](../test-results/assistant-0121/empty-ar.png)
- [Active conversation](../test-results/assistant-0121/active-conversation.png)
- [Structured proposal](../test-results/assistant-0121/recipe-proposal.png)
- [Mobile English](../test-results/assistant-0121/mobile-en.png), [Arabic](../test-results/assistant-0121/mobile-ar.png), [Turkish](../test-results/assistant-0121/mobile-tr.png)
- [Scope/environment/service audit](../test-results/assistant-0121/audit.json)

Initial screenshot review found an empty-state scroll position clipping the illustration. Empty conversations now start at the top, with more compact welcome spacing. Mobile checks include 390 × 844 and a 390 × 540 focused-composer viewport. A physical mobile keyboard was not tested.

## Verification

Root typecheck, zero-warning lint, tools TypeScript check and all production builds passed. The first six new Chromium checks passed. A later combined eight-case run passed seven and reached the existing 60-second timeout in the multilingual provider-error matrix; this attempt is not a clean run. The final unchanged eight-case selection passed **8/8 in 3.6 minutes**, including the complete multilingual failure matrix in 58.4 seconds. No timeout or assertion was weakened. No full application suite was repeated.

Frontend 5173 and direct/proxied API health returned 200 with the exact health contract. Both development services remain running.
