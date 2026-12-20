# V2-012 Premium Registration

Registration now uses the existing V2 login presentation frame: the same kitchen background, burgundy ribbon, canonical Products bottles, official Brand logos, cream card, shared navigation and shared footer. Registration-only CSS widens the card for the existing form and gives Personal and Restaurant choices clear selected states. No asset copies or dependencies were added.

The original registration form and its handlers are unchanged inside the frame: account types, all personal and restaurant fields, optional city, Zod validation, password visibility, pending verification redirect, authentication context, errors, sign-in return destination and guest link. The login page source and its styles were not edited. Only the `/register` route gained the existing V2 auth shell class; other pages retain their route classes.

## Evidence

Full-page EN/AR/TR desktop (1440 px) and mobile (390 px) captures of both account types are in [screenshots/v2-012](screenshots/v2-012). The visual test uses browser-only catalog fixtures and no live account or email. The existing isolated auth suite uses an ephemeral local MongoDB and test email provider.

## Verification

- `tests/register-v2.spec.ts`: 6/6 passed, covering EN/AR/TR desktop/mobile, both account types, every existing field, password visibility, validation, sign-in return link and overflow.
- Focused `tests/auth.spec.ts`: 7/7 passed, covering personal/restaurant registration, mobile required fields, persistence, pending verification, verified login, delivery failures and resend, plus EN/AR/TR layouts.
- Existing `tests/login-v2.spec.ts`: 6/6 passed after the change.
- Root `npm run typecheck`, `npm run lint` and `npm run build` passed. Direct and proxied health checks returned the exact liveness contract; both local services remain on 5000/5173.

V2-012 changed `client/src/pages/RegisterPage.tsx`, `client/src/features/auth/register-v2.css`, the route class condition in `client/src/layouts/AppLayout.tsx`, `tests/register-v2.spec.ts`, this document, `AGENTS.md` and `docs/PROJECT_CONTEXT.md`. Screenshots are ignored local evidence. No backend, database, Gemini, credentials, original project, login page, other completed page, push or deployment change occurred.
