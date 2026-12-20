# V2-011 Premium Login

The supplied `login-v2` kit was read in full and adapted as a presentation frame around the existing login form. Its warm kitchen and ribbon are byte-identical to the assets already in `client/public/assets/my-lab-v2`, so the page reuses those files. The three bottles use the canonical Products artwork, and both wordmarks use the existing official `Brand` component and Progress logo. The shared V2 navigation and footer remain the actual site components. The approved reference's Google, remember-me and recovery controls were omitted because this application does not support them.

The form still uses the original Zod validation, accessible fields, password visibility toggle, safe return destination, authentication context, session handling, errors, password-changed notice, verification redirect, registration link and guest link. The new frame makes no provider or backend request of its own. CSS is scoped to `login-v2-shell` and `.sl-login-v2`; Register and other completed pages retain their existing design.

## Screenshots

Final full-page captures are in [screenshots/v2-011](screenshots/v2-011): English, Arabic and Turkish at 1440 px desktop and 390 px mobile. Arabic desktop keeps the reference's showcase-left/card-right composition while content inside the card remains RTL.

## Verification

- `tests/login-v2.spec.ts`: 6/6 passed, covering EN/AR/TR, desktop/mobile, canonical imagery, form links, password visibility, validation and overflow. Browser-only catalog fixtures keep screenshot states stable; the product API and database were not changed.
- Focused `tests/auth.spec.ts`: 5/5 passed with isolated local MongoDB and test email delivery, covering account login/logout and password changes, safe and guest redirects, localized forms and error UI.
- Root typecheck, zero-warning lint and production build passed.
- Direct and proxied `GET /api/health` returned the exact liveness contract. Both local development servers remain running on 5000 and 5173.

V2-011 edited `client/src/features/auth/LoginFrame.tsx`, `client/src/features/auth/login-v2.css`, `client/src/pages/LoginPage.tsx`, `client/src/layouts/AppLayout.tsx`, the three translation JSON files, `tests/login-v2.spec.ts`, this document, `AGENTS.md` and `docs/PROJECT_CONTEXT.md`. Screenshot PNGs are ignored local evidence. No original-project, backend, database, secret, Gemini, registration-page, other completed-page, dependency, push or deployment change was made.
