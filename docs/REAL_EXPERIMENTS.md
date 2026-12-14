# Prompt 014 — Real Experiments and administrator video management

**Updated by Prompt 016.6:** [simplified publishing and direct local uploads](EXPERIMENT_UPLOAD_ADMIN.md) supersede the original YouTube-only mandatory publication fields and multi-step review workflow described below. Legacy YouTube records, optional scientific details, administrator checks and verified-evidence protections remain supported.

Implemented December 12, 2026. Public page: `/experiments`. Protected manager: `/admin/experiments`.

## Design and content

The supplied `ExperimentsVisual.tsx` and scoped stylesheet are integrated into the existing React application. The mandatory target is `experiments-kit/reference/approved-no-products.png`. The page uses the supplied clean kitchen background, a compact hero, two equal desktop workspace columns, three library cards per row, approximately 65/35 video/ingredient columns, equal tasting/comparison panels, and the evidence/AI footer. Amber borders, emerald selection, orange accents and shared navigation/footer are retained. There are no added products, bowls, vegetables or pedestals in the hero, and no obsolete AI Recipes navigation item.

Public content comes from MongoDB, with loading/error/retry and honest empty states. The actual development API currently returns an empty published list; no reference names, recipes, dates, scores or source video were seeded into Atlas. Search, featured/evidence filters, selection, exact weights, preparation notes, actual tasting tables and comparable prediction bars are functional. At narrow widths the library and detail panels stack. EN/AR/TR resources merge the supplied dictionaries with management, privacy, validation and evidence labels.

All supplied images/references and the 15.061-second, 1920×1080 source clip were inspected. The HappyWan clip visibly contains a HeyGen watermark. It remains under `experiments-kit/source-media/`, unchanged, outside public/build assets; extracted inspection frames are private cache artifacts. It was not uploaded, published or assigned to an experiment. The kit poster crops are copied only as explicit illustrative placeholders; real records use canonical YouTube thumbnails or the neutral local SVG fallback. They are not experimental evidence.

## Administrator access: explicit, deny by default

Personal and Restaurant remain account types. Authentication, registration, password/session handling, Brevo and environment files are unchanged. Administrative authorization uses a separate `experiment_admins` collection, keyed by an existing verified account's immutable user UUID. Every protected request checks the current server session and current grant, so revocation takes effect on the next request. No registration/profile field or browser storage value can grant administrator access.

No live administrator grant was made during implementation. A trusted local operator can grant or revoke a specific existing verified account using the existing private server database configuration:

```powershell
npm run db:experiment-admin -- --grant "EXISTING_VERIFIED_USER_UUID"
npm run db:experiment-admin -- --revoke "EXISTING_VERIFIED_USER_UUID"
```

Replace the placeholder with the chosen account's UUID. The signed-in account's own `/api/auth/me` response includes its `user.id`; do not use an email address in this command. The command refuses an invalid ID, nonexistent/unverified account or unavailable database, does not create users, and never changes their Personal/Restaurant type. It creates/checks the administrator index only as part of an explicit grant. The grant helper was tested only against isolated loopback MongoDB.

After granting the account, open `/admin/experiments`, or use **Manage experiments** on the public page while signed in. Ordinary authenticated users see an access-denied page; guests must sign in. There is no public grant endpoint.

## Adding and managing videos without code changes

1. Upload genuine footage to YouTube yourself, choose Unlisted and permit embedding. Unlisted is not private: anyone with the link can view/share it. Obtain appropriate participant consent and avoid confidential content. Generated/watermarked material, including HappyWan, must be labeled illustrative.
2. In the manager, create a draft with an English title, optional Arabic/Turkish titles/descriptions, actual catalog ingredients and exact gram quantities. Drafts may omit the trial date. A save requires at least one valid ingredient; missing quantities are never invented. Supporting ingredients retain their existing provisional source status.
3. Paste the YouTube link. Add optional duration, public team label, actual preparation steps and evidence notes. No API key or paid hosting service is needed. No video is downloaded or rehosted by SauceLab.
4. Enter actual tasting records if they exist, using anonymous codes and consent confirmation. Leave unmeasured scores blank. Illustrative records cannot contain actual tasting rows or acquire real-experiment loading eligibility.
5. Save and preview the draft. Preview does not publish and its Lab action is explicitly disabled. Publishing requires a valid video, preparation instructions, evidence notes, a non-future date for a real trial, and separate publication/evidence-review confirmations. These confirmations authorize this recipe snapshot and its non-identifying results to become public; no private My Lab recipes are queried or copied automatically.
6. Published records can be featured, unfeatured, unpublished, edited or deleted with confirmation. Editing returns the record to draft and clears its featured flag. Multiple published experiments can be featured. Optimistic versions reject stale edits. Referenced recipe evidence cannot be deleted; scientifically verified records remain immutable and require a new record for correction.

Publishing is a content-administrator review, not scientific verification. It does not set the legacy `verificationStatus` to `verified`, grant a recipe a lab-tested badge, train a provider or calibrate AI. Legacy records without explicit web publication metadata remain nonpublic.

## YouTube safety and playback

The shared parser accepts HTTPS canonical watch, youtu.be, shorts and embed formats on the explicit YouTube hostname allowlist. It rejects spoofed hosts, credentials, unsupported ports/formats/parameters, duplicate video parameters and invalid 11-character IDs. The application extracts the ID and constructs the iframe URL itself on `https://www.youtube-nocookie.com/embed/`; supplied URLs/HTML are never embedded directly.

There is no iframe or autoplay on page load. An explicit play click creates the player. The page discloses external thumbnail/playback processing. Canonical YouTube thumbnail URLs have a neutral local fallback. A direct YouTube link remains below the player, outside its controls, for blocked/disabled embedding. The implementation follows the [YouTube embedded-player parameters](https://developers.google.com/youtube/player_parameters), including an adequately sized player viewport. A future frontend host with a restrictive CSP must allow `frame-src https://www.youtube-nocookie.com` and `img-src https://i.ytimg.com` alongside its local asset policy.

**Playback verification limit:** the controlled browser test successfully creates the privacy-enhanced iframe only after a click, operates the intercepted player, and verifies the fallback link. A separate real Google-demo embed probe could not load YouTube here; direct requests to both `youtube-nocookie.com` and `i.ytimg.com` failed with network `EACCES`. Real external playback, a particular owner's Unlisted video, regional restrictions and YouTube embedding permissions are therefore not claimed as verified. No owner-provided real YouTube video link was supplied in this task.

## Tasting and prediction integrity

Nine defined metrics use a 0–10 scale: sweetness, heat/pungency, sourness, saltiness, smokiness and creaminess are intensity scores; taste, texture and overall are acceptance scores. Values have at most two decimal places. Null means unmeasured; zero is a real score. Server averages use only recorded values, with a separate count for each metric. Public rows receive numbered tester labels; private anonymous aliases never appear in public DTOs.

The existing Flavor Engine has estimates for the six intensity dimensions only. Taste/texture/overall acceptance predictions remain null. An administrator may explicitly capture a deterministic estimate while the trial is prospective, before entering tasting scores, with a blank/future trial date. Managed metadata stores the validated YouTube identifier and the human metric scale/definition version. The snapshot stores the engine/profile versions, capture time, composition fingerprint and estimates. Subsequent ingredient changes invalidate it. Public comparisons require the identical composition, an actual trial time after capture, and recorded actual values for the same metric/scale. Otherwise no comparison bar is invented. The capture time and model/profile versions are visible beside available comparisons.

The existing immutable scientific evidence fields and validators remain separate from the new managed `web` metadata. Legacy sensory/physical measurements are not fabricated from incomplete web tasting rows. Verified evidence still requires a date, procedure, genuine references and recorded evidence. Recording/publishing a web trial does not alter any flavor, nutrition, cost, mixing or AI calibration formula. Prompt 015 was not started.

## APIs and Lab loading

- `GET /api/experiments` and `GET /api/experiments/:id`: published records only, whitelisted public DTOs, no private tester aliases. The list supports bounded search, featured and evidence queries; unknown query fields are rejected.
- `GET /api/experiments/access`: authenticated administrator-capability check.
- `GET/POST /api/admin/experiments`, `PATCH/DELETE /api/admin/experiments/:id`, `GET .../:id/preview`, and `POST .../:id/{publish,unpublish,featured,prediction}`: verified-session and server grant required. Mutations also require the existing exact trusted origin, JSON and session-bound CSRF protections, a bounded limiter and strict Zod input. Creation/public listing are bounded to 200 managed records.
- `/lab?experiment=<uuid>` fetches the published snapshot and asks for confirmation before replacement. It reuses the existing validated application queue, PourController, undo/redo and account/guest draft protection. Cancel preserves the existing draft. Unsupported ingredients, illustrative records and quantities outside bowl limits are explained and cannot be loaded; no substitution or automatic commercial scaling occurs.

## Verification and screenshots

Executed checks:

- Root `npm run typecheck`, zero-warning `npm run lint`, and `npm run build` passed.
- `node --import tsx --test tests/unit/experiments.test.ts`: **3/3** parsing, missing-value/zero averages and strict input tests passed.
- From `server/`, `node --import tsx --test tests/experiments.test.ts`: **10/10** isolated API/browser cases passed, including guest/user/admin authorization, manual grant/revocation, draft persistence and visibility, validation, publication, search/filter, private alias redaction, prospective predictions, comparable averages, missing data, unsupported/bowl-limit loading, video click/fallback, public selection, admin create/edit/preview/publish/feature/unpublish/delete, localization, confirmed Lab loading/cancel/undo, and verified-evidence date/procedure/immutability preservation.
- From `server/`, `node --import tsx --test tests/database.test.ts`: **7/7** existing database/reference/evidence tests passed. Migration tests run only in their fresh isolated database, never Atlas.

All mutation fixtures use a fresh `mongodb://127.0.0.1:...` database and fresh sessions; real credentials/provider keys are overridden before app imports. Browser stable catalog/session reads use snapshots from that isolated API to avoid irrelevant request bursts, while experiment reads/mutations still execute against the real isolated server. Production limit values were not weakened. The unrelated full browser suite was not run.

Earlier attempts are not counted as clean runs: initial TypeScript narrowing needed explicit validated values; the first player test exposed a fallback link overlay blocking the player and the link was moved outside it. An expanded browser run exceeded the unchanged aggregate request budget; stable fixture reads were cached and the final full focused suite passed. Screenshot capture from a scrolled admin form was corrected by returning to the top before capture. The real YouTube network failure is documented above.

Screenshots render the running Vite application. Populated screenshots contain clearly named isolated synthetic test records and intercepted illustrative thumbnail fixtures, not production experiments:

- [1440×810 public workspace](../test-results/experiments-014/populated-1440.png)
- [1920×1080 public workspace](../test-results/experiments-014/populated-1920.png)
- [768 tablet](../test-results/experiments-014/populated-768.png)
- [390 mobile](../test-results/experiments-014/populated-390.png)
- [Arabic desktop RTL](../test-results/experiments-014/arabic-1440.png), [Arabic mobile](../test-results/experiments-014/arabic-mobile.png)
- [Turkish tablet](../test-results/experiments-014/turkish-768.png), [Turkish mobile](../test-results/experiments-014/turkish-390.png)
- [Administrator form](../test-results/experiments-014/admin-1440.png), [mobile form](../test-results/experiments-014/admin-390.png), [published management state](../test-results/experiments-014/admin-published-1440.png)
- [Actual live empty library](../test-results/experiments-014/live-empty-1440.png), [empty mobile](../test-results/experiments-014/empty-mobile.png)

The implementation was visually compared with the mandatory clean reference. Remaining differences are the existing approved navbar/footer, actual/empty data instead of reference fiction, explicit privacy/evidence/scale/version disclosures, missing-metric states, administrator controls when authorized, and limited resolution of supplied illustrative fixture crops. Content length and localization increase panel heights; pixel-identical parity is not claimed.

## Modified files and protected scope

New feature code: `client/src/features/experiments/{ExperimentsVisual.tsx,experiments.css,ExperimentsWorkspace.tsx,AdminExperimentsWorkspace.tsx,admin-experiments.css,ExperimentLoader.tsx,presentation.ts}`, `client/src/pages/{ExperimentsPage.tsx,AdminExperimentsPage.tsx}`, `client/src/services/experiments.ts`, and `shared/src/experiments.ts`.

New backend code: `server/src/models/ExperimentAdmin.ts`, `server/src/middleware/experimentAdmin.ts`, `server/src/scripts/experimentAdmin.ts`, `server/src/services/experiments.ts`, `server/src/controllers/experiments.ts`, and `server/src/routes/experiments.ts`.

Integration edits: `client/src/App.tsx`, the import/loader mount only in `client/src/pages/InteractiveLabPage.tsx`, aligned additions in the three locale JSON files, `shared/src/index.ts`, `server/src/models/Experiment.ts`, the Experiment-specific portion of `server/src/validators/records.ts`, and `server/src/routes/index.ts`. Root/server `package.json` add only the manual grant script; no dependencies were installed or upgraded and the lockfile is unchanged.

Tests/documentation/assets: `tests/unit/experiments.test.ts`, `server/tests/experiments.test.ts`, this document, `AGENTS.md`, `docs/PROJECT_CONTEXT.md`, dedicated `client/public/assets/experiments/` files, and generated screenshots/cache inspection artifacts.

The source/assets/environment audit records the existing integration edits above and **303 unchanged baseline files**, including Home, Products, My Lab, assistant, calculator, bowl/controller/engine implementations, actual environment files, lockfile, existing artwork and all supplied kit/source-media files. No live experiment fixture, grant, recipe copy, database migration, real email, Gemini request, paid service, deployment, remote push, LAN/firewall change or Prompt 015 work occurred. Final read-only probes returned exact direct/proxied health 200, readiness connected, ten products, an empty published-experiment list and guest admin 401. Both original development services are retained on 5173/5000.
