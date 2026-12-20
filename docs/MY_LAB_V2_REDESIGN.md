# V2-009 Premium My Lab redesign

## Scope and implementation

Read `my-lab-v2/PROMPT_FOR_CODEX.txt` and `README.md` completely and used `reference/approved.png` as the primary visual target. The extracted React/CSS kit supplied layout scaffolding. The application now has a short kitchen hero, canonical Progress bottles, a left desktop workspace, cream dashboard, burgundy and gold actions, recipe cards, restaurant controls and a light footer. The sidebar stays on the left in Arabic. Mobile stacks the workspace after the recipe content.

Only the My Lab presentation, My Lab guest styling, route-scoped shell styling, three matching translation files, focused tests and this documentation changed for this task. The V2 kitchen background and ribbon were copied to `client/public/assets/my-lab-v2/`. Canonical bottle images remain sourced from `/assets/products-redesign/bottles/`. The kit's illustrative recipe images and counts were not used.

The existing `MyLabWorkspace` still fetches private recipes through the same authenticated service. It continues to calculate appearance and flavor from the shared engine, derive activity from saved records, and own favorite, edit, duplicate, compare, delete, batch export and Lab handoff handlers. The redesign presents missing experiment links and verified savings as unavailable; no illustrative numeric data is displayed. Recipe previews are generated from each saved composition, not stock sauce photography.

## Guest redirect investigation

`/my-lab` intentionally displays a guest sign-in prompt without requesting private recipes. The sign-in link returns to `/my-lab`. Recipe APIs remain authenticated on the server. The old foundation test expected automatic redirect to `/login`, contradicting the implemented guest contract. It now tests the prompt, return link and absence of private cards. The same foundation test also expected the removed Product Details heading; its assertion was updated to the current Product overview heading.

## Verification

- Root typecheck, zero-warning lint and production build passed.
- Direct backend and Vite proxy health returned the exact health contract; live product API returned ten records from MongoDB. No production writes occurred.
- Focused Chromium tests passed for desktop EN/AR and mobile EN/AR at 390 px, including RTL, left desktop sidebar, no horizontal overflow and actual dynamic previews. Isolated restaurant fixtures covered filtering, search, sorting, list view, favorite update, edit dialog, duplication, comparison, delete confirmation and batch controls. A personal fixture confirmed restaurant tools are absent. Guest access and the full desktop navigation test passed.
- Tests use isolated browser response fixtures for recipe data. Screenshots intentionally show those fixtures, not production user recipes. Live recipe CRUD was not exercised to protect production records.

## Screenshots

- [English desktop](screenshots/my-lab-v2/english-desktop.png)
- [Arabic desktop](screenshots/my-lab-v2/arabic-desktop.png)
- [English mobile](screenshots/my-lab-v2/english-mobile.png)
- [Arabic mobile](screenshots/my-lab-v2/arabic-mobile.png)

Local frontend: `http://localhost:5173/my-lab`. Local backend: `http://localhost:5000`.
