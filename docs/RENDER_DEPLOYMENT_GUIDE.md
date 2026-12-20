# SauceLab: next Render deployment stage

Repository: https://github.com/jawadshahen28/SauceLab — branch `main`.
The exact application release commit and verification results are recorded in [GITHUB_RELEASE_REPORT.md](GITHUB_RELEASE_REPORT.md). Resolve the current final publication SHA with `git rev-parse HEAD` after cloning `main`; later audit-report-only commits do not change the application snapshot.

No Render service, deployment, paid plan or storage resource was created by this release.

The fresh-install security audit required updating the development-only `mongodb-memory-server-core` to 12.0.0, removing its vulnerable MongoDB 7.5 driver. Both the test helper and unchanged production Mongoose now resolve MongoDB 7.9.1. Full dependency and production-only audits report zero vulnerabilities. The new default isolated test binary is MongoDB 8.3.16; tests may need to download it from the official MongoDB host into the ignored local cache. This does not change the live Atlas database.

## Architecture and commands

Use Node.js **24 LTS** (`.node-version` selects major 24), npm **10+**. The workspace engine also accepts Node 22.22+; release verification uses the installed Node 24 runtime. All commands below run at the repository root:

```sh
npm ci --include=dev
npm run build
npm run start --workspace=@saucelab/server
```

For Render, use **`npm ci --include=dev && npm run build`** as the build command and **`npm run start --workspace=@saucelab/server`** as the start command. Keep the service root at the monorepo root. Build tools are dev dependencies and must be present during the build even when NODE_ENV is production.

The root build compiles `shared/` first, then the Vite React client and Express backend. Outputs are `shared/dist`, `client/dist` and `server/dist`; do not commit them. The backend start command executes `server/dist/index.js`. Workspaces link the actual built shared package. Linux asset-path casing is checked separately from the Windows build.

The recommended initial architecture is **one Node web service serving both the built SPA and `/api` on the same HTTPS origin**. Production Express serves only `client/dist`, falls back to its index for SPA routes, and preserves JSON API 404s and missing-asset boundaries. The existing frontend uses relative credentialed `/api` URLs; the Vite proxy works only during development. Same-origin production serving avoids new cross-site cookie and CSRF behavior. Static serving is production-only and leaves both local development services unchanged.

A separate static-site/API deployment requires a deliberate API rewrite/proxy plus review of cookie/origin behavior. Do not deploy only `client/dist` with a catch-all rewrite and expect the existing relative API URLs to work automatically. [Render SPA rewrite documentation](https://render.com/docs/redirects-rewrites), [Node service documentation](https://render.com/docs/deploy-node-express-app).

## Configuration names

Copy no real local environment files. Enter secrets privately in the hosting environment. Safe templates are `server/.env.example` and `client/.env.example`; their names cover the actual startup schemas and map configuration.

Backend names:

```text
PORT
NODE_ENV
CLIENT_URL
MONGODB_URI
JWT_SECRET
AI_PROVIDER
GEMINI_API_KEY
GEMINI_MODEL
EMAIL_PROVIDER
BREVO_API_KEY
BREVO_SENDER_EMAIL
BREVO_SENDER_NAME
EMAIL_VERIFICATION_SECRET
EMAIL_DAILY_LIMIT
EMAIL_ACCOUNT_DAILY_LIMIT
EXPERIMENT_MEDIA_DIR
EXPERIMENT_MAX_VIDEO_MB
EXPERIMENT_FFMPEG_PATH
EXPERIMENT_FFPROBE_PATH
STORE_DRIVING_ROUTE_URL
STORE_WALKING_ROUTE_URL
```

Public build-time configuration only:

```text
VITE_STORE_TILE_URL
VITE_STORE_TILE_ATTRIBUTION
VITE_STORE_DARK_TILES
```

No Gemini, Brevo, MongoDB, JWT, verification, session or CSRF secret may use a VITE_ name. Blank optional tile settings use standard OpenStreetMap tiles; custom providers require appropriate terms and visible attribution. If using a custom tile URL, make the same public tile-origin configuration available to the backend's production CSP as well as the frontend build. Routing endpoints are optional permitted/self-hosted OSRM-compatible profiles; unset endpoints retain external Google directions and honest unavailable in-page routing.

Use production NODE_ENV. Render provides PORT; Express listens on the platform interface in production. CLIENT_URL must be the exact final HTTPS public application origin. It is the single trusted production mutation/CORS origin, not a wildcard or a comma-separated list. Temporary Cloudflare hostnames and localhost aliases are trusted only in development; Vite host allowances are not production settings. Do not broaden forwarded-header trust without verifying the actual hosting topology. The current conservative limiter can share a proxy IP bucket.

Configure MongoDB Atlas through the backend MONGODB_URI, with the intended database name, TLS and a least-privilege database account. Allow only the deployment's documented outbound network addresses where feasible. Do not print, commit or copy the credentialed URI into frontend configuration. Existing database data and administrator grants must be retained; never run a destructive reset or an unreviewed migration during deployment. Seed/migration scripts remain explicit/manual source scripts; the application does not auto-seed at startup.

Keep the current Gemini provider/model selection; this release does not change the model or consume generation quota. Configure the provider key privately on the backend and retain free-tier project controls and existing application budgets. Brevo needs a privately configured key and authorized sender; independent JWT and email-verification secrets must meet the actual startup validation requirements. There is no separate invented SESSION_SECRET or CORS_ORIGINS variable: sessions derive from the existing server configuration and CORS derives from CLIENT_URL.

## Health, security and SPA behavior

- `GET /api/health` is liveness only and returns exactly `{ "status": "ok", "service": "SauceLab API" }`.
- `GET /api/ready` checks database readiness; it can return 503 while liveness remains 200. Use it when deciding whether database features are ready.
- Verify products, login/verification, cookie restoration, CSRF mutation, logout and media authorization on the actual final HTTPS origin after a separately authorized deployment.
- Production cookies retain Secure, HttpOnly, host-prefix and SameSite protections. Authentication logic and existing grants were not rewritten.
- The production CSP permits same-origin scripts/API/media, the actual map tile origin and privacy-enhanced YouTube frames/thumbnail origin. It does not expose backend credentials or enable arbitrary script providers.
- Browser routes such as `/lab`, `/products/hot-chili`, `/where-to-buy` and protected-page entry paths must load the SPA directly. Missing API endpoints must stay JSON 404s, and missing assets/dotfiles must not serve a sensitive file.

## Videos, thumbnails and durable storage

The MP4 and extracted JPEG thumbnail for the three currently published real experiments, plus one older published-media snapshot, are bundled under `client/public/assets/experiment-media/<uuid>.mp4` and `<uuid>.jpg`. The production client build copies these files to `client/dist/assets/experiment-media/`, and the API media stream falls back to these build assets only when local disk storage does not contain the same UUID. The fallback preserves HTTP Range responses and does not expose unbundled draft/private media. The current UUID, byte and hash mapping is recorded in [PRODUCTION_EXPERIMENT_MEDIA_REPAIR.md](PRODUCTION_EXPERIMENT_MEDIA_REPAIR.md).

This bundle resolves the 404s for those already-published live records. It is a fixed deployment snapshot, not a durable upload-storage solution.

**A free Render web service does not provide persistent local upload storage.** Its filesystem changes are lost on restart/redeploy, and persistent disks require a paid service. Do not enable one under this task's free-only authorization. See [Render free-instance limitations](https://render.com/docs/free) and [persistent disk requirements](https://render.com/docs/disks).

The current implementation stores processed videos/thumbnails on local disk and MongoDB stores their metadata/references. A single free web service can demonstrate the application, but it cannot safely preserve ongoing uploads. Before a durable production video launch, choose an explicitly authorized persistent storage architecture: an existing persistent host/volume, or a separately implemented and reviewed object-storage adapter. No such external adapter has been invented or enabled in this release. Store-locator photos differ: their normalized bytes are stored with the MongoDB store documents and follow database backups.

The local original upload directory remains `var/experiment-media/` unless the private configuration overrides it. It is excluded from Git along with private backups, raw videos and camera originals containing GPS. The release created an ignored local backup of both existing media files, a SHA-256 file manifest, and read-only media/experiment-reference metadata. These private backup files must never be attached to public issues or committed. Keep an encrypted off-machine backup under owner control before deployment; the local release backup is not a substitute for disaster recovery.

Migration plan:

1. Freeze upload mutations briefly and capture consistent file hashes and associated MongoDB metadata/references through an authorized private backup.
2. Provision the explicitly approved durable storage destination; do not assume free ephemeral disk is durable.
3. Copy processed videos and thumbnails verbatim, retaining UUID filenames and their relative URL relationships. Set EXPERIMENT_MEDIA_DIR to the durable Linux path if retaining the local-disk adapter.
4. Verify byte hashes, ownership/read/write permissions, published playback, HTTP Range seeking and private-draft access. Existing relative API media URLs can remain unchanged when the disk adapter and stable IDs are retained.
5. Retain all existing MongoDB experiments/media records and administrator grants; do not re-seed, renumber, delete or fabricate experiment evidence. For a future object-storage adapter, migrate references explicitly with a private backup and reviewed rollback plan.
6. Resume uploads only after a restart/redeploy test confirms persistence. Keep the original local files and backup until that acceptance test passes.

FFmpeg and FFprobe are required for upload inspection, transcoding and frame extraction. The pinned dependencies select platform-specific binaries at installation; do not copy Windows node_modules to Linux. Optional binary override names are listed above. Verify executable permissions/codecs on the actual Linux runtime and budget processing time/CPU for the configured maximum video size. Argon2 also needs its compatible native package installation.

## Remaining checks for the next stage

- Choose a durable, explicitly authorized upload-storage solution before treating video upload as production-safe on Render.
- Set private hosting configuration, exact origin and Atlas access; test HTTPS auth/email using an authorized isolated account and sender.
- Confirm Linux native FFmpeg/FFprobe/Argon2 operation on the actual host. A fresh clone verifies installation/build on the local platform, not a real Linux deployment.
- Keep unresolved store coordinates honest (Desmar and the BİG address discrepancy); in-page routing remains unconfigured unless a permitted service is supplied.
- One-off optional asset-preparation tools may need their original input files and conversion tools. Runtime assets are already included, so these tools are not part of install/build/start. Lossless GPS-free source-photo copies are published under `assets-source/sauces/sanitized`; original camera files remain private locally.
- No Render deployment has occurred. Public branding approval for an eventual hosted demo remains separate from the explicit approval to publish this source repository.
