# SauceLab roadmap

Target: **December 20, 2026**.

Current December 12 update: Prompt 011 completes the Gemini provider; Prompt 012 implements bounded optimization, additive improvement, recipe comparison and restaurant production/ingredient costing. See [RECIPE_DEVELOPMENT.md](RECIPE_DEVELOPMENT.md). Experimental calibration, measured taste evidence, permanent saving and release remain pending. Historical verification notes below retain their original dates.

**Open external dependency — not complete:** clear back-label photos for all ten approved Progress sauces, followed by verified field transcription. Collect actual purchase prices, sensory evaluations, real mixture results and measured properties separately. This does not block provisional analysis. Checklist: [PRODUCT_DATA_COLLECTION.md](PRODUCT_DATA_COLLECTION.md).

Prompt 009 implements tasks 11–12 and the basic cost/allergen foundations; model calibration, verified label intake, Gemini, optimization and permanent recipes remain future work. See [FLAVOR_ENGINE.md](FLAVOR_ENGINE.md) for current scope and final executed verification.

Prompt 009 final checks: root typecheck, zero-warning lint, all builds, **54 unit tests, 36 isolated API tests and a clean complete 71/71 Chromium run passed (9.4 minutes)**. The continuous 100 g/110 g analysis flow and all prior pouring/mixing/account regressions passed. Development remains running; no live records/configuration were changed. Manufacturer back-label collection above is still pending, not completed by this implementation.

These 24 substantial tasks guide implementation, with core laboratory value prioritized for the hackathon. Later work depends on verified inputs and available time; this is sequencing, not a claim that future features are built. Keep each task reviewable and update status as work completes.

| # | Target window | Task and completion criteria | State |
|---|---|---|---|
| 1 | Dec 7 | Foundation: monorepo, localized shell, health API, security/configuration, documentation and checks | Complete; typecheck/lint/build and 4 integration tests passed |
| 2 | Dec 7 | Asset intake: original logo/photos, transparent exports, provenance and local usage approval | Complete for local preview; public branding approval and separate reference archive pending |
| 3 | Dec 7 | Design system: responsive colors, typography, spacing, glass panels, focus, motion and RTL patterns | Complete in Prompt 002 |
| 4 | Dec 7 | Home: introduce company/platform and clear lab entry using real components | Complete in Prompt 002; 9 browser/API tests passed |
| 5 | Dec 7 | About Progress: neutral product-led brand introduction and SauceLab goals | Complete in Prompt 003; verified company history still unprovided |
| 6 | Dec 7 | Products: shared catalog, search/filters, ten details routes, explicit unknowns and selected-product Lab handoff | Complete in Prompt 003; 18 regression/integration tests passed |
| 7 | Dec 7 | Recipe contracts: Zod schemas, ingredient identities, gram quantities and evidence labels | Storage/evidence contracts in Prompt 004; pure versioned local draft/history contracts and exact gram state in Prompt 006 |
| 8 | Dec 7 | Lab workspace: clickable approved bottles, central bowl, spices/extra-ingredient controls | Implemented in Prompt 006 with real API bottles, original layered SVG and clearly proposed supporting set |
| 9 | Dec 7 | Mixing state: add/remove/adjust grams, proportions, undo and reset without AI | Implemented in Prompt 006, including validated local persistence and Guest/Personal/Restaurant isolation |
| 10 | Dec 8 | Visual mixing: pouring/bottle/bowl animation, estimated color and texture, reduced motion | Prompt 007/007.1 pouring retained; Prompt 008 adds automatic/manual stirring, a metallic SVG spoon, gradual artistic blending, dry-only rendering, remixing and persisted presentation history. Prompt 009 adds sensory estimates; measured physical properties remain pending |
| 11 | Dec 11 | Deterministic engine: explicit assumptions and estimated flavor/color/texture profiles | Implemented Prompt 009: pure shared versioned heuristic engine, separate source coverage/bounds, color reuse, exact optional costs and guest API |
| 12 | Dec 11 | Live analysis: localized estimates, quantity validation and transparent provenance/coverage labels | Implemented Prompt 009: compact expandable EN/AR/TR/RTL panel, accessible radar/meters and missing-data states |
| 13 | Dec 11 | Experimental intake: real mixtures, quantities, videos, tasting/measurement schemas and provenance | Existing evidence models + typed Prompt 009 composition/profile-version comparison interface; actual intake/calibration remains pending |
| 14 | Dec 12 | Real Experiments page: real evidence, tested-versus-predicted comparisons and filters | Planned |
| 15 | Dec 12 | AI provider boundary: replaceable interface, Gemini free-tier adapter, validated output, quotas and failure handling | Complete in Prompt 011; privacy, strict output validation and quota/error controls preserved |
| 16 | Dec 12–13 | AI Recipes: generate new recipes from requests with untested labels and structured ingredients | Integrated into Lab in Prompts 010–012; genuine structured generation verified |
| 17 | Dec 13 | Guided mixing: integrate recommendations, explanations and food pairings while preserving offline core lab | Implemented through integrated chat, additive application and editorial pairings; no tasted-result claims |
| 18 | Dec 13–14 | Optimization/similarity: transparent constraints, recipe matching and suggested adjustments | Bounded candidate validation/comparison and constraints in Prompt 012; uncalibrated, no global-optimum guarantee |
| 19 | Dec 14 | Restaurant tools: production scaling, portion quantities and cost calculations from verified/user-entered costs | Implemented Prompt 012: local production scaling, portion/day/month ingredient costing, normalized savings and currency/unknown safeguards |
| 20 | Dec 14–15 | Allergen information: verified ingredient sources, unknown handling and recipe-level aggregation | Prompt 009 foundation implemented; actual verified manufacturer declarations remain pending back-label collection |
| 21 | Dec 7 | Persistence: opt-in MongoDB connection, five validated models, safe seed and Product API | Implemented/tested; live Atlas and ten products verified; owner corrected URI prefix and clean normal restart passed |
| 22 | Dec 7 | Accounts: Login/Register/Profile/Settings, hashed passwords, JWT HttpOnly cookies, authorization and guest quotas | Complete for accounts/profile/security in Prompt 005; 14 API + 28 browser tests passed; future AI/lab quotas remain deferred |
| 22.1 | Dec 7 | Mandatory email verification: Brevo, secure OTP, limited pending sessions, safe development cleanup | Complete: 27 API + 33 browser tests passed; one live Brevo message accepted (201), inbox unconfirmed; one unverified account removed and ten products preserved; no password recovery or AI/lab work |
| 23 | Dec 17–18 | My Lab: save/compare recipes, personal and restaurant management with ownership checks | Planned |
| 24 | Dec 19–20 | Release: end-to-end flows, RTL/accessibility/mobile checks, security/performance, free deployment and demo rehearsal | Planned |

Prompt 007 adds the original bottle-pouring experience, steel bowl, compact height-aware layout and artistic unmixed accumulation. Prompt 007.1 isolates its frame loop from Motion projection microtasks. Prompt 008 now adds automatic and manual stirring, artistic linear-RGB color blending and coherent presentation history/persistence. It preserves one accepted quantity commit per pour, exact grams, account boundaries and existing configuration. See MIXING_SIMULATION.md. Prompt 009 now implements deterministic local analysis; details and final verification are in FLAVOR_ENGINE.md.

Prompt 007 validation: typecheck, zero-warning lint, all builds, 16 unit tests, 27 isolated API tests and all 51 browser tests passed. Final localized landscape and progress checks passed after review; actual screenshots and an 11.84-second local video are recorded in PROJECT_CONTEXT.md. Atlas still has ten approved products without duplicates and the environment is unchanged. Development remains running.

Prompt 006 delivers the functional local laboratory foundation; Prompt 007/007.1 implement reliable pouring and Prompt 008 implements stirring/blending. Prompt 009 deterministic analysis is now authorized and implemented. Prompt 010 provider assistance remains deferred and requires separate authorization. The local laboratory makes no recipe/user/product writes, sends no real email and changes no credentials. Validation and remaining scope are recorded in PROJECT_CONTEXT.md and INTERACTIVE_LAB.md.

If time tightens, protect tasks 1–12 and a reliable demo. Prioritize validated content and honest estimates over unsupported claims. Persistence, accounts, and advanced optimization can move beyond the demo rather than being rushed into unsafe or misleading behavior. Deployment providers and free quotas must be verified when chosen; never silently enable billing.

Prompt 002 combines asset preparation with the previous design-system and Home-page tasks to reduce the number of prompts. The 24 substantive work packages remain tracked here; packages 2–4 were delivered together. At the end of Prompt 002, only the Home collection was complete and full Products/details remained planned.

Prompt 003 combines work packages 5 (About Progress) and 6 (Products) to reduce the number of prompts. Both pages, details, supporting-ingredient previews and the stable /lab?product=<id> handoff are now complete. No MongoDB, authentication, AI or mixing implementation was started. Next is work package 7, followed by the lab; verified product/company information and public brand approval are still external inputs.

Prompt 004 combines database initialization and the Product API. Package 21's connection/models/seed and package 6's real Product API integration were brought forward together; subsequent owner-authorized live Atlas verification confirmed ten approved products and frontend database retrieval. A duplicated configuration prefix is corrected only in the current process environment; see DATABASE.md before restarting. The client fallback is explicitly labeled and shares the canonical seed. Authentication (22), Gemini (15) and simulation (8–12) remain deferred. This phase adds no real experiments, users or active proposed ingredients.

Prompt 005 brings package 22 account/profile work forward: Guest/Personal/Restaurant experiences, real MongoDB registration/login, Argon2id, revocable JWT cookies, CSRF/origin validation, profile/password persistence, Personal-to-Restaurant upgrade and protected routes. Successful technical banners are removed without changing the Home/Products design or database integration. Auth tests use isolated local MongoDB, never live Atlas accounts. Email recovery/verification, deployment hardening and future usage quotas remain later work. No recipe, Gemini or mixing work is authorized by this phase.
