# V2-007 Gemini optimization repair — December 18, 2026

## Cause

The free-model Gemini endpoint intermittently returned HTTP 503 with provider status `UNAVAILABLE` for the same non-sensitive 72 g creaminess optimization that also returned HTTP 200. One 503 arrived after 25.351 seconds; a successful provider response took about 22 seconds. These observations rule out a fixed model name, key, quota (429), or structured-schema rejection as the observed cause. SauceLab's former 15-second per-attempt timeout could also abort a valid slow response before it arrived. The old 35-second server and 40-second browser limits left little room for the existing single retry after a slow upstream 503. No provider body, key, or generated text was logged.

## Change

- Increased the Gemini per-attempt timeout from 15 to 30 seconds and the existing single transient-500/503 retry delay from 0.3 to 1 second. The provider still makes at most two attempts and does not retry key, quota, model, validation, timeout or network failures blindly.
- Increased the API request deadline from 35 to 70 seconds and the client request deadline from 40 to 75 seconds so one slow upstream retry can complete.
- Added an isolated slow-503 recovery test. Model allowlist, structured output schema, server-side response/operation validation, deterministic engine, visual pages, credentials, prices and provider quotas are unchanged. A repeated upstream 503 still returns an error.

## Verification

- One post-change genuine V2 `/api/ai/chat` optimization returned HTTP 200 with one `new-batch` proposal totaling exactly 72 g in 24.552 seconds. It passed the existing server response and development-constraint validation. No recipe or database write was made.
- Twenty isolated provider/operation tests passed, including slow 503 recovery, bounded repeated 503, quota/key/model rejection, timeout handling and unchanged generation schema. Three focused Chromium Gemini/optimization cases passed.
- Root typecheck, zero-warning lint and production build passed after removing the temporary diagnostic script. Direct backend and frontend health/readiness remained 200, with both development services running on 5000/5173.
- The build watcher restarted the former local backend under restricted network access, briefly leaving Atlas disconnected while health stayed 200. Only the verified V2 backend watcher was stopped and restarted with network access on port 5000. Final direct and proxied readiness returned 200/connected, the database catalog returned ten products, and the frontend remained on 5173.

The upstream 503 can recur; this repair gives a slow successful response and one permitted retry enough time to reach the user while retaining explicit failure if both attempts fail.
