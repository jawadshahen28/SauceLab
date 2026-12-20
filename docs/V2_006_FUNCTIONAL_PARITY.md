# V2-006 functional parity check — December 18, 2026

## Local restoration

- Compared original and V2 `server/.env` locally without displaying values. The files are byte identical, contain all required MongoDB, JWT, Gemini, Brevo and verification settings, and remain ignored by Git. `GEMINI_MODEL` is blank in both, so both use the application's `gemini-3.5-flash-lite` default. `CLIENT_URL` names the local LAN origin; development also trusts `localhost:5173` and `127.0.0.1:5173` for the current port. Vite proxies `/api` to `127.0.0.1:5000`.
- Copied the original experiment MP4 and JPEG into V2 `var/experiment-media/`. Hashes match the read-only originals. The directory is ignored by Git.
- Copied the already downloaded MongoDB 8.3.16 test binary into V2's ignored `.cache/mongodb-binaries/` so isolated authentication and recipe tests do not need a network download.
- No application code, original project file, Atlas configuration or production record was changed. No seed, migration, real email, push or deployment was run.

## Live checks

| Area | Status | Evidence / limit |
| --- | --- | --- |
| Backend and proxy | PASS | Direct and proxied `/api/health` returned the exact contract; direct and proxied `/api/ready` returned MongoDB connected. |
| MongoDB catalog | PASS | `/api/products` returned 10 database products. |
| Gemini configuration and generation | PASS | `/api/ai/status` reported configured with the shared default model; a real request returned HTTP 200 and one recipe proposal. |
| Gemini optimization | FAIL | Three real development requests returned HTTP 503, including a correctly identified 72 g new-batch creaminess request. Safe response code was `AI_UNAVAILABLE`; no provider body or secret was inspected. Isolated browser optimization behavior passed 11/11. |
| Deterministic analysis and Lab | PASS | `/api/analysis/mixture` returned 200. Browser Lab and analysis checks passed. |
| Authentication and sessions | PASS in isolation | 13 focused browser cases passed against an isolated MongoDB and fake email provider. Anonymous live profile access returned 401. Existing live account login was not tested because no credentials were supplied. |
| Brevo | CONFIGURED, delivery NOT TESTED | Required local settings are populated. Fake-provider registration and verification passed in isolation; no real message was sent. |
| Saved recipes and My Lab | PASS in isolation | Nine recipe API/browser checks passed with owner isolation, persistence, editing and deletion. Two My Lab functional browser cases passed. Existing live user recipes were not opened without credentials. |
| Experiment media | PASS | Published experiment list returned one video. Direct and proxied media returned 206 for a 1,024-byte range. Chromium played and decoded the 15.061-second MP4; playback advanced past one second. |
| Store Locator | PASS | Live endpoint returned six stores; Chromium rendered all six. Seven focused locator cases passed. |
| EN/AR/TR and RTL | PASS | Live Chromium switched to Arabic RTL, retained Arabic after reload and switched to Turkish. Focused Lab, locator, auth and optimization locale cases passed. |

## Verification attempts and limits

- Root `npm run typecheck`, `npm run lint` and `npm run build` passed.
- The initial 44-case combined Chromium run had 28 passes, 12 skipped after an authentication setup failure caused by a blocked MongoDB binary download, and three My Lab visual baseline failures because ignored `.cache/my-lab-final/overflow-*.json` comparison files were absent. The isolated MongoDB binary was copied; all 13 authentication cases then passed across the suite and one focused rerun. The one focused rerun resolved a Playwright trace-directory collision caused by running two Playwright processes concurrently. All 11 smart optimization cases passed. Nine isolated saved-recipe cases passed.
- The My Lab visual baseline checks remain unverified. Their missing prior comparison files cannot be reconstructed as historical evidence from the current view. Functional My Lab cases passed.
- The local V2 frontend is `http://localhost:5173/`; the backend is `http://localhost:5000/`. Both existing development servers were left running.
