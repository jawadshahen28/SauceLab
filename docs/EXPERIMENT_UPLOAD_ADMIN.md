# Prompt 016.6 — simplified experiment publishing

Implemented December 14, 2026. Admin: `/admin/experiments`; public library: `/experiments`.

Administrators can select or drop MP4, WebM or MOV files, preview the video, see transfer percentage/processing status, cancel, replace the video or thumbnail, enter a title in one language, choose Real Experiment/Illustrative Video, and Save Draft or Publish. Publishing is one intentional action; it does not require separate review checkboxes or three translations. Existing administrator grants and session/CSRF/origin checks are reused. No live administrator or account was created or changed.

The dark upload dashboard replaces only the admin interface. The approved public shell/card styling remains; uploaded videos use their own extracted frame and native inline controls, with seek/volume/fullscreen/mobile support. Existing privacy-enhanced YouTube playback and optional illustrative artwork remain available for YouTube records. Empty ingredients/tasting/comparison panels are hidden; Load in Lab appears only for a valid, supported real ingredient recipe. There is no scientific verification, measurement, recipe or execution date fabricated for a basic video.

## Storage and processing

Default storage: **`<project root>/var/experiment-media/`**, outside source code and excluded from Git. Server configuration, without changing actual environment secrets:

| Setting | Default |
| --- | --- |
| `EXPERIMENT_MEDIA_DIR` | project `var/experiment-media` |
| `EXPERIMENT_MAX_VIDEO_MB` | 200 (configurable 1–1024) |
| `EXPERIMENT_FFMPEG_PATH` | pinned local FFmpeg binary |
| `EXPERIMENT_FFPROBE_PATH` | pinned local FFprobe binary |

Only metadata, unique UUID references, state and attachment references are stored in `experiment_media`; video/image bytes stay on disk. Original device filenames and paths are not persisted. Files stream through a byte-limited pipeline into UUID staging files; the application does not read a large video into a memory buffer. Length/type rejections close the connection, and actual interrupted transfers remove staging data. Two concurrent uploads globally and one per administrator are allowed, with the existing API limiter plus a media write limiter. No paid storage or remote video analysis is used.

Magic bytes and FFprobe validate actual containers, video streams, readable duration and dimensions. MOV and incompatible codecs are converted to browser-compatible H.264/AAC MP4 using local FFmpeg. Compatible MP4/WebM are retained. Duration, output format/size/upload timestamp and a JPEG from a real video frame are extracted automatically. Custom JPEG/PNG thumbnails are validated and re-encoded. Processing has bounded subprocess deadlines; missing/incompatible tools or unreadable files produce localized errors. Pinned dependencies are `ffmpeg-static@5.3.0` and `ffprobe-static@3.1.0`, required for real inspection, conversion and thumbnails; the model/provider configuration is unchanged.

WebM recordings without a duration header are normalized locally to a finite, seekable MP4, then probed for the actual duration. An additional generated live-style WebM fixture verifies this case; no client-supplied duration is trusted. After that compatibility addition, the seven upload/API/browser cases passed again, along with server typecheck; final lint/compiled checks are included in the completion record.

Compatibility completion: **7/7 upload cases passed again**, including that duration-less WebM, real EN/AR/TR dashboard uploads/publication/player checks and staging cleanup. Final server typecheck, tools TypeScript check, zero-warning lint and server production compilation all passed. The full root production build had already passed with the unchanged final client/shared implementation. Final live health/readiness/catalog checks remain 200/200/200 with ten products and anonymous media administration 401.

Media URLs are relative, for example `/api/experiment-media/<uuid>/video`. The existing Vite `/api` proxy and Cloudflare host/origin configuration apply unchanged. GET/HEAD support single HTTP byte ranges (206, suffix/open-ended ranges and 416 rejection), so seeking streams partial bytes. Draft/unattached media require the current authenticated experiment-administrator permission. Anonymous access is granted only while an experiment referencing that media is published. Safe UUID/extension checks prevent path traversal; the media directory is not exposed as an unrestricted static directory.

Attachment references are acquired atomically before saving a record and locked against deletion. Deletion/replacement removes only unreferenced media, with a second authoritative experiment-reference check. A file used by another experiment survives. Failed/abandoned unsaved selections are cleaned by the editor where possible. Browser crashes or temporarily locked files can leave unreferenced files for maintenance; run the bounded cleanup command to remove at most 50 unreferenced uploads older than 24 hours:

```powershell
npx tsx server/src/scripts/cleanupExperimentMedia.ts
```

This command uses existing server database configuration and checks references again before deletion. It was not run against the live database during implementation.

### Backup and deployment

Back up **both `experiments` and `experiment_media` MongoDB collections and the entire configured media directory** as one consistent set. Pause uploads/edits or take a consistent storage snapshot while copying. Restore the metadata and the same UUID filenames together, then set `EXPERIMENT_MEDIA_DIR` to that restored directory. Run the server with read/write access to it. Keep package binaries/licenses or configure supported system FFmpeg/FFprobe paths.

A deployment needs a **persistent writable disk/volume** for these files. Ephemeral containers/serverless filesystems and static-only hosting do not preserve uploads; a Cloudflare Tunnel exposes the local service but does not store or back up its files. No paid storage, deployment or infrastructure was enabled here.

## Localization and evidence integrity

One original title/description in EN/AR/TR is sufficient. Missing translations fall back to that original on save. Optional translation review fields and an explicit Translate with Gemini button are available. The provider disclosure is visible beside that action. Translation transmits only the chosen text/language, never the video, participant data, prices or account/session information. It uses the configured reviewed Gemini model/key on the server, strict structured output, one request/no automatic retry, one concurrent translation and a 20-request daily application budget. Failure leaves the original text publishable. No genuine Gemini call was made for this task; translation transport was tested in isolation.

Actual execution date, ingredients, preparation, evidence/limitation notes, actual tasting rows and prospective prediction capture remain under Additional Experiment Details. Existing tester-consent requirements, anonymized public results, per-metric unknown values and prediction timing/composition/version checks remain. Verified scientific records stay immutable; legacy scientific evidence still requires its original recipe/date/procedure/source conditions. Basic publication remains unverified. `publishedAt` is recorded automatically and displayed separately from `performedAt`; neither substitutes for the other.

## Actual verification and attempts

Real local uploads were performed with small FFmpeg-generated isolated test videos, not fabricated live experiments. Tests created temporary loopback MongoDB instances, isolated admin/user sessions and a temporary media directory; all records/files were cleaned up. A streaming same-origin test proxy served the actual running Vite UI against that isolated API. Upload bytes, server processing, publication/library reads, image extraction and native video/range playback were real. Repeated identity/catalog/settings read DTOs were cached from the actual isolated API to avoid exhausting the unchanged shared rate limit; uploads, mutations and playback were not mocked.

The final focused command passed **17/17** in one run:

```powershell
# From server/
node --import tsx --test --test-concurrency=1 tests/experiment-upload.test.ts tests/experiments.test.ts
```

Coverage includes MP4/WebM/MOV conversion, real frame/duration extraction, custom thumbnails, streamed upload percentage, cancellation and staging cleanup, minimal one-language draft/publication, edit/unpublish/feature/confirmed delete, shared-file preservation/replacement cleanup, public/private media access, relative URLs and byte-range seeking, fake/oversized uploads, origin/CSRF/admin rejection, optional translation/fallback with no retries, legacy YouTube flows, actual tasting/prospective evidence/verified immutability, existing confirmed Lab loading and undo, EN/AR/TR/RTL and mobile. Three pure experiment unit tests also passed. YouTube playback was checked with a controlled embed fixture; no claim is made of verifying live third-party video availability.

Earlier non-clean attempts are not counted as clean runs. They exposed an uncached-read publication timeout in the combined Turkish UI run, a missing exact accessible selector for the revised evidence dropdown, an incomplete-header test connection reused after an early oversized rejection, and a viewport check made before resize/font layout settled. Read fixtures were isolated, the dropdown was explicitly labeled, early rejected upload connections now close, the interruption probe uses its own socket, and containment checks still enforce the same bounds after layout settles. Interrupted staging cleanup and all old evidence rules passed in the final run.

Root typecheck, zero-warning lint and production builds passed during implementation; final source-check/record-regression/runtime/audit results are recorded below after completion. Existing uncommitted work was preserved. There was no live database mutation, administrator grant, real email, real Gemini request, model/secret change, paid service or next-prompt work.

Final finished-source root `npm run typecheck`, `npm run lint` (zero warnings) and `npm run build` all passed. Seven additional isolated database/product/record-evidence regressions passed, including user secrecy, ingredient activation, recipe evidence references and readiness/liveness separation. Together with the final 17 experiment cases and three pure unit cases, **27 focused checks passed** across the documented commands.

[Protection audit](EXPERIMENT_UPLOAD_PROTECTION.json): 338 baseline source/assets/environment files checked, 323 unchanged, and only the 15 existing experiment/contracts/configuration/localization files listed in the audit changed. Added files/dependencies are listed below. Protected pages, Lab/controllers, assistant/model, My Lab, all public artwork, analysis engines, authentication/grant sources and the actual environment match the baseline.

[Runtime checks](EXPERIMENT_UPLOAD_RUNTIME.json): exact direct/proxied health, connected readiness and ten MongoDB products return 200; anonymous media administration returns 401. A first audit coincided with a shared-build watcher restart and briefly saw readiness 503; the final checks were rerun after MongoDB reconnected. The public list changed from zero to one during implementation because a non-test video, “صوص الدجاج المقرمش,” appeared outside the isolated test dataset. It was preserved, not altered or deleted; consequently the report truthfully records `publishedUnchanged: false` rather than claiming an unchanged list.

That existing live video was then checked **read-only** in the actual running application: one card, relative media URL, HTTP **206**, real duration **15.061 seconds**, native controls and successful seeking; **zero API mutations** occurred. See [live playback results](EXPERIMENT_UPLOAD_LIVE_PLAYBACK.json) and [actual local player](screenshots/experiment-upload/live-local-player.png). The configured public tunnel hostname returned `ERR_NAME_NOT_RESOLVED` in the browser here, so public-tunnel playback is not claimed. No tunnel URL/origin configuration or process was changed.

## Screenshots

- [Upload dashboard, English](screenshots/experiment-upload/admin-en.png)
- [Actual upload progress](screenshots/experiment-upload/upload-progress.png)
- [Video preview and extracted thumbnail](screenshots/experiment-upload/preview-en.png)
- [Published library card](screenshots/experiment-upload/library-en.png)
- [Native public player](screenshots/experiment-upload/player-en.png)
- [Arabic RTL mobile preview](screenshots/experiment-upload/preview-ar.png)
- [Arabic RTL player](screenshots/experiment-upload/player-ar.png)
- [Turkish mobile upload UI](screenshots/experiment-upload/admin-tr.png)

## Changed files

Existing: `.gitignore`, `package-lock.json`, `server/package.json`, `server/.env.example`, `server/src/config/env.ts`, `server/src/routes/index.ts`, experiment controllers/services and the experiment portion of record validation, `shared/src/experiments.ts`, client experiment services/admin/public presentation and scoped styles, EN/AR/TR `experiments` translations, and existing experiment regressions.

New: `server/src/models/ExperimentMedia.ts`, `server/src/services/experimentMedia.ts`, `server/src/routes/experimentMedia.ts`, `server/src/ai/providers/experimentTranslation.ts`, `server/src/scripts/cleanupExperimentMedia.ts`, `client/src/services/experimentMedia.ts`, `client/src/features/experiments/AdvancedExperimentDetails.tsx`, and `server/tests/experiment-upload.test.ts`. State notes and this report accompany them. Home, Products, My Lab, Interactive Lab/artwork/controllers, assistant/optimization/model configuration, authentication and existing administrator grants remain unchanged.

## Remaining limits

Upload conversion/thumbnail generation is local CPU work; large-file throughput and unsupported codecs/platforms are not exhaustively benchmarked. The application streams large files, but tests used small isolated clips rather than uploading 200 MB. Translation was not tested with a genuine provider request to preserve quota. Same-origin relative playback/ranges passed both isolated proxy and real local playback checks; the configured Cloudflare hostname could not be resolved in this environment. Deployment persistence/backups and optional abandoned-upload cleanup must be operated as documented.
