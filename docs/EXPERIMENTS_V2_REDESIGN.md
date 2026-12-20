# V2-008 Premium Real Experiments — December 18, 2026

## Integration and scope

Read `experiments-v2/PROMPT_FOR_CODEX.txt` and `README.md` fully and used `reference/approved.png` as the visual target. The kit's presentation and scoped CSS informed the cream, burgundy and gold hero, two-panel library/player layout, warm cards and responsive RTL design. The real route still uses the existing MongoDB loader, presentation mapping, administrator access check and confirmed Lab handoff. The admin editor and backend were not changed.

The hero uses the exact three canonical Products bottle assets through `CanonicalProductImage`; kit bottle copies and the illustrative screenshot are not used as real-product or experiment evidence. The two decorative SVGs were copied to `client/public/experiments-v2/`. The two supplied schematic MP4s and posters remain in `experiments-v2/assets/` outside the production public folder. Vite serves only these four allowlisted files under `/__dev/experiments-v2/` for localhost development. Production build contains **zero demo MP4 files**.

The demo section is visibly labeled as local development, illustrative and untested. It requires a local browser and an explicit Show action or `/experiments?demo=1`. Its 60/40 g mayonnaise/ketchup and 75/25 g mayonnaise/sweet chili amounts, steps and suggested uses come from the supplied kit. It makes no API mutation and never joins the published experiment list. Existing real records retain their actual titles, footage, evidence labels, ingredients, procedure and results; missing facts remain stated as missing. The live published record currently has a video but no supplied recipe or measured results, so those panels do not fabricate content.

## Files

- Public presentation: `client/src/features/experiments/ExperimentsV2Visual.tsx`, `DemoPreview.tsx`, `experiments-v2.css`; the existing `ExperimentsWorkspace.tsx` now renders the new public presentation. `ExperimentsVisual.tsx` remains for the unchanged admin preview.
- Route shell and local media delivery: `client/src/layouts/AppLayout.tsx`, `client/vite.config.ts`, two decorative files in `client/public/experiments-v2/`.
- Aligned EN/AR/TR copy: three `client/src/locales/*/translation.json` files. Focused browser checks: `tests/experiments-v2.spec.ts`.
- No server, database model, environment, secret, video storage, other completed page, original project, Git remote or deployment was changed.

## Verification

- Root `npm run typecheck`, zero-warning `npm run lint`, and `npm run build` passed. EN/AR/TR translation key alignment passed.
- Final focused Chromium run passed **6/6**. It played the existing real MP4 past 0 seconds, played both supplied schematic MP4s past 0 seconds, verified their 206 range delivery, checked actual database/preview separation, canonical bottle URLs, anonymous admin denial, search, mobile overflow, Arabic RTL, and the YouTube iframe/direct fallback. One earlier 6-case run had two transient missing-record failures while concurrent builds restarted the backend; the stable rerun passed all six.
- Existing isolated experiment suite passed **10/10** after restoring the legacy card Lab button, accessible filter control and YouTube fallback class. The isolated upload suite passed **7/7**, including administration, real uploads, publication, Range seeking and EN/AR/TR playback. An earlier combined run exposed the two presentation compatibility gaps and ended 15/17; both were fixed and rerun successfully.
- Home layout/language and translation parity checks passed **2/2**. One broader legacy navigation test still expects guests to be redirected from My Lab to Login, whereas the current My Lab route remains accessible; that test failed and My Lab was not modified for this page task.
- Final live direct/proxied `/api/ready` returned 200 with MongoDB connected; `/api/experiments` returned one published record. The V2 frontend remains `http://localhost:5173/` and the API `http://localhost:5000/`.

## Screenshots

- [Arabic desktop](screenshots/experiments-v2/arabic-desktop.png)
- [English desktop](screenshots/experiments-v2/english-desktop.png)
- [English mobile](screenshots/experiments-v2/english-mobile.png)

These local screenshots show the one real published record and the explicitly enabled development preview. The approved reference includes illustrative example records and a composed food photo that are not real published data; those were not copied into the live library.
