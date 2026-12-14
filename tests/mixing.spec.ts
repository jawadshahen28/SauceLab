import { photoBowlBounds, stirEllipse } from './lab-photo-geometry.js';
import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { addIngredient, createDraft, mixMixture, compositionFingerprint, serializeMixture } from '@saucelab/shared';

interface VisualFrame { phase: string; pose: string | null; blend: number; marbling: number; stream: string | null; fill: string | null; weight: string | null }
declare global { interface Window { mixingRecording: { done: boolean; frames: VisualFrame[] } } }
test.use({ reducedMotion: 'no-preference', viewport: { width: 1440, height: 900 }, video: 'on' });
const total = (page: Page) => page.getByTestId('mixture-total');
const status = (page: Page) => page.locator('[data-mixing-status]');
const stage = (page: Page) => page.locator('[data-mix-phase]');
const mix = (page: Page) => page.getByRole('button', { name: 'Mix Sauce', exact: true });
async function fixture(page: Page, dry = false) {
  const draft = addIngredient(addIngredient(createDraft(), { ingredientId: dry ? 'proposed-paprika' : 'barbecue', sourceType: dry ? 'supporting-ingredient' : 'progress-product', grams: 25 }), { ingredientId: dry ? 'proposed-black-pepper' : 'mayonnaise', sourceType: dry ? 'supporting-ingredient' : 'progress-product', grams: 50 });
  await page.addInitScript((value) => { if (!sessionStorage.getItem('mix-fixture')) { localStorage.setItem('saucelab.lab.v1.guest', value); sessionStorage.setItem('mix-fixture', '1'); } }, serializeMixture({ past: [], present: draft, future: [] }));
  await page.goto('/lab?product=barbecue'); await expect(total(page)).toHaveText(/^(75|٧٥)(g|غ)$/);
  // Restored grams can render before the catalog/auth scope is ready for commands.
  await expect(page.locator('.mix-action')).toBeEnabled();
}
async function capture(page: Page, name: string) { await page.screenshot({ path: `test-results/mix-008-${name}.png` }); }
async function record(page: Page, kind: 'mix' | 'pour', action: () => Promise<unknown>) {
  await page.evaluate((kind) => {
    const recording: Window['mixingRecording'] = { done: false, frames: [] }; window.mixingRecording = recording;
    let started = false; const deadline = performance.now() + 12000;
    function sample() {
      const stage = document.querySelector('[data-mix-phase]');
      const phase = stage?.getAttribute(kind === 'mix' ? 'data-mix-phase' : 'data-pour-phase') ?? 'idle';
      if (phase !== 'idle' && phase !== 'completed') started = true;
      if (started) recording.frames.push({ phase,
        pose: document.querySelector(kind === 'mix' ? '[data-stage=mixing-spoon]' : '[data-stage=animated-bottle]')?.getAttribute('transform') ?? null,
        blend: Number(document.querySelector('[data-layer=blended-surface]')?.getAttribute('data-blend-progress') ?? 1),
        marbling: Number(document.querySelector('[data-layer=blended-surface] [data-layer=blend-marbles]')?.getAttribute('opacity') ?? 0),
        stream: document.querySelector('[data-layer=pouring-stream]')?.getAttribute('data-flow') ?? null,
        fill: document.querySelector('.mixing-bowl')?.getAttribute('data-fill-scale') ?? null,
        weight: document.querySelector('[data-testid=mixture-total]')?.textContent ?? null });
      recording.done = (started && (phase === 'idle' || phase === 'completed')) || performance.now() > deadline;
      if (!recording.done) requestAnimationFrame(sample);
    } requestAnimationFrame(sample);
  }, kind);
  await action(); await page.waitForFunction(() => window.mixingRecording.done, undefined, { timeout: 15000 });
  const frames = await page.evaluate(() => window.mixingRecording.frames);
  await test.info().attach(`${kind}-painted-frames`, { body: JSON.stringify(frames), contentType: 'application/json' });
  expect(frames.map((frame) => frame.phase)).toEqual(expect.arrayContaining(kind === 'mix' ? ['entering', 'stirring', 'exiting'] : ['moving', 'tilting', 'pouring', 'returning']));
  expect(new Set(frames.map((frame) => frame.pose)).size).toBeGreaterThan(5);
  if (kind === 'mix') {
    expect(frames.some((frame) => frame.blend > .1 && frame.blend < .8 && frame.marbling > .2)).toBe(true);
    expect(new Set(frames.map((frame) => frame.blend)).size).toBeGreaterThan(8);
    expect(new Set(frames.map((frame) => frame.fill)).size).toBe(1);
    expect(new Set(frames.map((frame) => frame.weight)).size).toBe(1);
    await expect(page.locator('[data-stage=mixing-spoon]')).toHaveCount(0);
  } else expect(frames.some((frame) => frame.stream)).toBe(true);
  return frames;
}
async function pour(page: Page, name: string, grams: string, expected: string) {
  await page.getByRole('button', { name: `Select ${name}`, exact: true }).click();
  await expect(page.locator('.selected-bottle-stage h2')).toHaveText(name);
  await page.getByLabel('Quantity (g)', { exact: true }).fill(grams);
  await record(page, 'pour', () => page.getByRole('button', { name: 'Add to Bowl', exact: true }).click());
  await expect(total(page)).toHaveText(expected);
}

test('redesigned lab keeps five animated pours, repeated mustard, mixing history, refresh and reset functional', async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error' && !message.text().includes('401')) errors.push(message.text()); });
  await page.goto('/lab');
  await expect(total(page)).toHaveText('0g');
  await pour(page, 'Original Barbecue Sauce', '25', '25g');
  await expect(page.locator('.flavor-analysis')).toHaveAttribute('data-analysis-status', /provisional|partially-supported/);
  await expect(page.locator('.flavor-analysis .sensory-row')).toHaveCount(6);
  await pour(page, 'Real Mayonnaise', '50', '75g');
  await pour(page, 'Yellow Mustard', '20', '95g');
  await pour(page, 'Yellow Mustard', '10', '105g');
  await page.getByRole('button', { name: 'Spices', exact: true }).click();
  await pour(page, 'Paprika', '5', '110g');
  await expect(page.locator('.mixture-row')).toHaveCount(4);
  await record(page, 'mix', () => mix(page).click());
  await expect(status(page)).toHaveAttribute('data-mixing-status', 'mixed');
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(status(page)).toHaveAttribute('data-mixing-status', 'unmixed');
  await page.getByRole('button', { name: 'Redo', exact: true }).click();
  await expect(status(page)).toHaveAttribute('data-mixing-status', 'mixed');
  await page.reload();
  await expect(total(page)).toHaveText('110g');
  await expect(status(page)).toHaveAttribute('data-mixing-status', 'mixed');
  await expect(page.locator('.mixture-row')).toHaveCount(4);
  await page.getByRole('button', { name: 'Reset Lab', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Reset Lab', exact: true }).click();
  await expect(total(page)).toHaveText('0g');
  await expect(page.locator('.mixing-bowl')).toHaveAttribute('data-fill-scale', '0.0000');
  await expect(page.locator('[data-layer=ingredient-deposits] [data-deposit]')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Chat with SauceLab AI', exact: true })).toBeEnabled();
  expect(errors).toEqual([]);
});

test('continuous live pouring, automatic mixing, paprika, remix, undo/redo and refresh end at exactly 100g', async ({ page }) => {
  test.setTimeout(90_000); const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error' && !message.text().includes('401')) errors.push(message.text()); });
  await page.goto('/lab'); expect(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(false);
  await expect(mix(page)).toBeDisabled();
  // A real UI reset precedes the continuous, non-navigating sequence.
  await page.getByRole('button', { name: 'Select Original Barbecue Sauce', exact: true }).click();
  await page.getByRole('button', { name: 'Add to Bowl', exact: true }).click();
  await page.getByRole('button', { name: 'Finish Pour', exact: true }).click();
  await page.getByRole('button', { name: 'Reset Lab', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Reset Lab', exact: true }).click();
  await pour(page, 'Original Barbecue Sauce', '25', '25g');
  await pour(page, 'Real Mayonnaise', '50', '75g');
  await pour(page, 'Yellow Mustard', '20', '95g'); await capture(page, 'unmixed');
  await record(page, 'mix', () => mix(page).click());
  await expect(status(page)).toHaveAttribute('data-mixing-status', 'mixed'); await expect(total(page)).toHaveText('95g'); await capture(page, 'completed');
  const base = await page.locator('[data-layer=blended-base]').getAttribute('data-estimated-color');
  await page.getByRole('button', { name: 'Spices', exact: true }).click(); await pour(page, 'Paprika', '5', '100g');
  await expect(status(page)).toHaveAttribute('data-mixing-status', 'needs-remixing');
  await expect(page.locator('[data-layer=blended-base]')).toHaveAttribute('data-estimated-color', base!);
  await expect(page.locator('[data-deposit="supporting-ingredient:proposed-paprika"]')).toHaveAttribute('data-grams', '5.00'); await capture(page, 'new-deposit');
  await record(page, 'mix', () => mix(page).click()); await expect(total(page)).toHaveText('100g'); await expect(status(page)).toHaveAttribute('data-mixing-status', 'mixed');
  await page.getByRole('button', { name: 'Undo', exact: true }).click(); await expect(status(page)).toHaveAttribute('data-mixing-status', 'needs-remixing'); await expect(total(page)).toHaveText('100g');
  await page.getByRole('button', { name: 'Redo', exact: true }).click(); await expect(status(page)).toHaveAttribute('data-mixing-status', 'mixed');
  await page.reload(); await expect(total(page)).toHaveText('100g'); await expect(status(page)).toHaveAttribute('data-mixing-status', 'mixed');
  await expect(page.locator('.mixture-row')).toHaveCount(4); await capture(page, '100g-restored'); expect(errors).toEqual([]);
});

test('availability, exactly one mix history step, finish, cancel, interruption, editing and removal', async ({ page }) => {
  test.setTimeout(60_000); await fixture(page);
  const historyLength = () => page.evaluate(() => JSON.parse(localStorage.getItem('saucelab.lab.v1.guest')!).past.length as number);
  const before = await historyLength();
  await mix(page).evaluate((element: HTMLButtonElement) => { element.click(); element.click(); });
  await expect(page.getByRole('button', { name: 'Undo', exact: true })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Add to Bowl', exact: true })).toBeDisabled();
  await page.getByRole('button', { name: 'Finish Mixing', exact: true }).click();
  await expect(status(page)).toHaveAttribute('data-mixing-status', 'mixed'); expect(await historyLength()).toBe(before + 1); await expect(total(page)).toHaveText('75g');
  await page.getByRole('button', { name: 'Undo', exact: true }).click(); await mix(page).click(); await page.getByRole('button', { name: 'Cancel Mixing', exact: true }).click();
  await expect(mix(page)).toBeEnabled(); await expect(status(page)).toHaveAttribute('data-mixing-status', 'unmixed'); expect(await historyLength()).toBe(before);
  await mix(page).click(); await page.getByRole('navigation', { name: 'Main navigation', exact: true }).getByRole('link', { name: 'Products', exact: true }).click();
  await page.goto('/lab?product=barbecue'); await expect(status(page)).toHaveAttribute('data-mixing-status', 'unmixed'); await expect(mix(page)).toBeEnabled();
  await mix(page).click(); await page.reload(); await expect(status(page)).toHaveAttribute('data-mixing-status', 'unmixed');
  await mix(page).click(); await page.getByRole('button', { name: 'Finish Mixing', exact: true }).click();
  await page.getByRole('button', { name: 'Edit Original Barbecue Sauce quantity', exact: true }).click();
  await page.getByLabel('Quantity for Original Barbecue Sauce (g)', { exact: true }).fill('20'); await page.getByRole('button', { name: 'Apply quantity', exact: true }).click();
  await expect(status(page)).toHaveAttribute('data-mixing-status', 'unmixed'); await expect(page.locator('[data-layer=blended-base]')).toHaveCount(0);
  await mix(page).click(); await page.getByRole('button', { name: 'Finish Mixing', exact: true }).click();
  await page.getByRole('region', { name: 'Selected ingredients' }).getByRole('button', { name: 'Remove Original Barbecue Sauce', exact: true }).click(); await expect(mix(page)).toBeDisabled();
  await expect(page.locator('.mixing-status')).toContainText('second ingredient');
  await page.getByRole('button', { name: 'Reset Lab', exact: true }).click(); await page.getByRole('dialog').getByRole('button', { name: 'Reset Lab', exact: true }).click();
  await expect(status(page)).toHaveAttribute('data-mixing-status', 'empty'); await expect(page.locator('[data-layer=blended-base]')).toHaveCount(0);
});

test('manual mouse stirring ignores stationary input, follows the spoon, completes, and can switch to automatic', async ({ page }) => {
  test.setTimeout(60_000); await fixture(page); await page.getByLabel('Mixing mode', { exact: true }).selectOption('manual'); await mix(page).click();
  await expect(stage(page)).toHaveAttribute('data-mix-phase', 'stirring');
  const box = await stirEllipse(page);
  const point = (angle: number) => ({ x: box.x + Math.cos(angle) * box.rx * .8, y: box.y + Math.sin(angle) * box.ry * .8 });
  const start = point(0); await page.mouse.move(start.x, start.y); await page.mouse.down();
  const progress = await page.getByRole('progressbar').getAttribute('aria-valuenow'); await page.waitForTimeout(250);
  await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', progress!);
  for (let index = 1; index <= 70; index++) { const p = point(index / 50 * Math.PI * 2); await page.mouse.move(p.x, p.y); }
  await page.mouse.up(); await capture(page, 'manual-mouse'); expect(Number(await page.getByRole('progressbar').getAttribute('aria-valuenow'))).toBeGreaterThan(35);
  await page.getByRole('button', { name: 'Automatic Mixing', exact: true }).click(); await expect(status(page)).toHaveAttribute('data-mixing-status', 'mixed'); await expect(total(page)).toHaveText('75g');
  await page.getByRole('button', { name: 'Undo', exact: true }).click(); await mix(page).click(); await expect(stage(page)).toHaveAttribute('data-mix-phase', 'stirring');
  const updated = await stirEllipse(page);
  await page.mouse.move(updated.x + updated.rx * .8, updated.y); await page.mouse.down();
  for (let index = 1; index <= 130; index++) { const a = -index / 50 * Math.PI * 2; await page.mouse.move(updated.x + Math.cos(a) * updated.rx * .8, updated.y + Math.sin(a) * updated.ry * .8); }
  await page.mouse.up(); await expect(status(page)).toHaveAttribute('data-mixing-status', 'mixed'); await expect(total(page)).toHaveText('75g');
});

test('mobile touch stirring captures safely without scrolling; outside scrolling remains available', async ({ page, context }) => {
  test.setTimeout(60_000); await page.setViewportSize({ width: 390, height: 844 }); await fixture(page);
  await page.getByLabel('Mixing mode', { exact: true }).selectOption('manual'); await mix(page).click(); await expect(stage(page)).toHaveAttribute('data-mix-phase', 'stirring');
  const box = await stirEllipse(page), y = await page.evaluate(() => scrollY);
  const session = await context.newCDPSession(page);
  const p = (angle: number) => ({ x: box.x + Math.cos(angle) * box.rx * .8, y: box.y + Math.sin(angle) * box.ry * .8, id: 1 });
  await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [p(0)] });
  for (let index = 1; index <= 65; index++) { await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [p(index / 50 * Math.PI * 2)] }); await page.waitForTimeout(16); }
  await capture(page, 'manual-mobile'); expect(Number(await page.getByRole('progressbar').getAttribute('aria-valuenow'))).toBeGreaterThan(35);
  expect(await page.evaluate(() => scrollY)).toBe(y);
  await session.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
  // A new captured gesture resumes the same operation; no history entry per movement.
  await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [p(0)] });
  for (let index = 1; index <= 80; index++) { await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [p(-index / 50 * Math.PI * 2)] }); await page.waitForTimeout(16); }
  await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await session.detach();
  await expect(status(page)).toHaveAttribute('data-mixing-status', 'mixed'); await expect(total(page)).toHaveText('75g');
  await expect(page.locator('.mixing-bowl')).not.toHaveClass(/is-manual/);
  await page.mouse.move(20, 750); await page.mouse.wheel(0, 400); await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(y);
});

test('reduced motion, dry-only blends, storage failure and unsupported blend recovery', async ({ page, context }) => {
  test.setTimeout(60_000); await page.emulateMedia({ reducedMotion: 'reduce' }); await fixture(page, true);
  await mix(page).click(); await expect(status(page)).toHaveAttribute('data-mixing-status', 'mixed');
  await expect(page.locator('[data-stage=mixing-spoon]')).toHaveCount(0); await expect(page.locator('[data-layer=blended-base]')).toHaveAttribute('data-texture', 'dry');
  await expect(page.locator('.mixing-status')).toContainText('Dry ingredients'); await page.reload(); await expect(status(page)).toHaveAttribute('data-mixing-status', 'mixed');
  const value = await page.evaluate(() => { const key = 'saucelab.lab.v1.guest', draft = JSON.parse(localStorage.getItem(key)!); draft.present.blend.version = 99; const value = JSON.stringify(draft); localStorage.setItem(key, value); return value; });
  await page.reload(); await expect(status(page)).toHaveAttribute('data-mixing-status', 'unmixed'); await expect(page.locator('.lab-notice')).toContainText('unsupported mixing');
  expect(await page.evaluate(() => localStorage.getItem('saucelab.lab.v1.guest'))).toBe(value);
  const other = await context.newPage(); await other.emulateMedia({ reducedMotion: 'reduce' });
  await other.addInitScript(() => Object.defineProperty(window, 'localStorage', { configurable: true, get() { throw new Error('Unavailable'); } }));
  await other.goto('/lab?product=barbecue'); await other.getByRole('button', { name: 'Add to Bowl', exact: true }).click();
  await expect(other.getByRole('button', { name: 'Add to Bowl', exact: true })).toBeEnabled(); await other.getByRole('button', { name: 'Select Real Mayonnaise', exact: true }).click();
  await other.getByRole('button', { name: 'Add to Bowl', exact: true }).click(); await expect(mix(other)).toBeEnabled(); await mix(other).click(); await expect(status(other)).toHaveAttribute('data-mixing-status', 'mixed'); await expect(total(other)).toHaveText('50g'); await other.close();
});

for (const language of ['en', 'ar', 'tr'] as const) test(`localized mixing and spoon alignment at requested viewport sizes in ${language}`, async ({ page }) => {
  test.setTimeout(90_000); const copy = JSON.parse(readFileSync(`client/src/locales/${language}/translation.json`, 'utf8'));
  await page.clock.install({time:new Date('2026-12-08T12:00:00Z')});
  await page.addInitScript((language) => localStorage.setItem('saucelab.language', language), language); await fixture(page);
  await page.clock.pauseAt(new Date('2026-12-08T12:10:00Z'));
  for (const [width, height] of [[1920, 1080], [1440, 900], [1366, 768], [1280, 800], [1024, 768], [768, 1024], [390, 844], [360, 800]]) {
    await page.setViewportSize({ width: width!, height: height! });
    const action=page.getByRole('button', { name: copy.lab.mix.action, exact: true });await expect(action).toBeEnabled();await action.evaluate((element:HTMLButtonElement)=>element.click()); await page.clock.runFor(300);
    await expect(stage(page)).toHaveAttribute('data-mix-phase', 'entering'); if (width === 1440) await capture(page, `${language}-entering`);
    await page.clock.runFor(1700); await expect(stage(page)).toHaveAttribute('data-mix-phase', 'stirring');
    const spoon = page.locator('[data-stage=mixing-spoon]'); await expect(spoon).toBeVisible(); expect(await spoon.getAttribute('transform')).toMatch(/translate\(/);
    const blend = page.locator('[data-layer=blended-surface]'); expect(Number(await blend.getAttribute('data-blend-progress'))).toBeGreaterThan(.1);
    await expect(page.getByRole('button', { name: copy.lab.mix.finish, exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await expect(page.locator('html')).toHaveAttribute('dir', language === 'ar' ? 'rtl' : 'ltr');
    if (width === 1440 || width === 390) await capture(page, `${language}-${width}-partial`);
    if(width===1366||width===390||width===360){const bowl=await photoBowlBounds(page);expect(bowl.y+bowl.height).toBeLessThanOrEqual(height!);expect(bowl.y).toBeGreaterThan(70);}
    await page.getByRole('button', { name: copy.lab.mix.finish, exact: true }).evaluate((element:HTMLButtonElement)=>element.click());
    await expect(status(page)).toHaveAttribute('data-mixing-status', 'mixed'); await expect(total(page)).toHaveText(await page.evaluate((language)=>new Intl.NumberFormat(language).format(75),language)+copy.lab.gramSymbol);
    await page.getByRole('button', { name: copy.lab.undo, exact: true }).evaluate((element:HTMLButtonElement)=>element.click());
  }
});

test('mixed draft fixture fingerprints never replace quantity validation', async ({ page }) => {
  const draft = addIngredient(addIngredient(createDraft(), { ingredientId: 'barbecue', sourceType: 'progress-product', grams: .1 }), { ingredientId: 'mayonnaise', sourceType: 'progress-product', grams: .2 });
  const completed = mixMixture(draft, compositionFingerprint(draft.entries));
  await page.addInitScript((value) => localStorage.setItem('saucelab.lab.v1.guest', value), serializeMixture({ past: [draft], present: completed, future: [] }));
  await page.goto('/lab'); await expect(status(page)).toHaveAttribute('data-mixing-status', 'mixed'); await expect(total(page)).toHaveText('0.3g');
  await page.getByRole('button', { name: 'Undo', exact: true }).click(); await expect(total(page)).toHaveText('0.3g'); await expect(status(page)).toHaveAttribute('data-mixing-status', 'unmixed');
});
