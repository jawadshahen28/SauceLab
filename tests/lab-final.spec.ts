import {enterQuote} from './helpers/quotes.js';
import { test, expect, type Page } from '@playwright/test';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';

const evidence = 'test-results/lab-0095';
mkdirSync(evidence, { recursive: true });
test.use({ reducedMotion: 'no-preference', viewport: { width: 1440, height: 810 }, video: 'on' });
const total = (page: Page) => page.getByTestId('mixture-total');
const status = (page: Page) => page.locator('[data-mixing-status]');
async function capture(page: Page, name: string) {
  await page.evaluate(() => { if (document.activeElement instanceof HTMLElement) document.activeElement.blur(); scrollTo({ top: 0, behavior: 'instant' }); });
  await page.screenshot({ path: `${evidence}/${name}.png`, fullPage: true });
}
async function choose(page: Page, name: string, grams: string) {
  await page.getByRole('button', { name: `Select ${name}`, exact: true }).click();
  await expect(page.locator('.selected-bottle-stage h2')).toHaveText(name);
  await expect(page.getByRole('button', { name: 'Add to Bowl', exact: true })).toBeEnabled();
  await page.getByLabel('Quantity (g)', { exact: true }).fill(grams);
}
async function add(page: Page, name: string, grams: string, expected: string) {
  await choose(page, name, grams);
  await page.getByRole('button', { name: 'Add to Bowl', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Add to Bowl', exact: true })).toBeEnabled();
  await expect(total(page)).toHaveText(`${expected}g`);
}
async function reset(page: Page) {
  await page.getByRole('button', { name: 'Reset Lab', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Reset Lab', exact: true }).click();
  await expect(total(page)).toHaveText('0g');
}
async function position(page: Page) {
  return page.locator('.mixing-bowl').evaluate((element: SVGSVGElement) => {
    const matrix = element.getScreenCTM()!, column = element.closest('.lab-workbench')!.getBoundingClientRect();
    const image = element.querySelector('[data-layer=photo-bowl-base]')!.getBoundingClientRect();
    const center = new DOMPoint(384, 181).matrixTransform(matrix);
    return { x: center.x - (column.left + column.width / 2), y: center.y - column.top, imageX: image.x - column.x, imageY: image.y - column.y, width: image.width, height: image.height };
  });
}

test('registered photo stays centered through three selections in EN AR TR at all requested viewports', async ({ page }) => {
  test.setTimeout(150_000); const measurements = [];
  const errors: string[] = []; page.on('pageerror', (error) => errors.push(error.message));
  for (const language of ['en', 'ar', 'tr'] as const) {
    const copy = JSON.parse(readFileSync(`client/src/locales/${language}/translation.json`, 'utf8'));
    await page.goto('/lab'); await page.evaluate((lang) => localStorage.setItem('saucelab.language', lang), language); await page.reload();
    for (const [width, height] of [[1440, 810], [1366, 768], [1920, 1080], [390, 844], [320, 800]] as const) {
      await page.setViewportSize({ width, height }); await page.goto('/lab');
      await expect(page.locator('.shelf-ingredient')).toHaveCount(10);
      await expect(page.locator('.shelf-ingredient').first()).toBeEnabled();
      await expect(page.locator('html')).toHaveAttribute('dir', language === 'ar' ? 'rtl' : 'ltr');
      const empty = await position(page);
      expect(Math.abs(empty.x)).toBeLessThanOrEqual(1);
      await capture(page, `${language}-${width}-empty`);
      for (const id of ['barbecue', 'mayonnaise', 'mustard']) {
        await page.locator(`[data-ingredient="progress-product:${id}"]`).click();
        await expect(page.getByRole('button', { name: copy.lab.addToBowl, exact: true })).toBeEnabled();
        const selected = await position(page);
        for (const key of ['x', 'y', 'imageX', 'imageY', 'width', 'height'] as const) expect(Math.abs(selected[key] - empty[key]), `${language}/${width}/${id}/${key}`).toBeLessThanOrEqual(1);
        measurements.push({ language, width, height, ingredient: id, empty, selected });
        await expect(page.locator('[data-layer=photo-bowl-base]')).toHaveCount(1);
        await expect(page.locator('[data-layer=photo-bowl-foreground]')).toHaveCount(1);
        await expect(page.locator('[data-layer=bowl-front],[data-layer=scene-garnish],[data-layer=pedestal]')).toHaveCount(0);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        expect(await page.locator('.mixing-bowl').evaluate((node) => getComputedStyle(node).transform)).toBe('none');
        if (width === 1440) await capture(page, `${language}-${width}-selected-${id}`);
      }
      await capture(page, `${language}-${width}-selected`);
      await page.reload(); await expect(page.locator('html')).toHaveAttribute('lang', language);
    }
  }
  writeFileSync(`${evidence}/centering-measurements.json`, JSON.stringify(measurements, null, 2));
  expect(errors).toEqual([]);
});

test('five painted pours reach 110g, preserve analysis through mixing, and retain manual/history semantics', async ({ page }) => {
  test.setTimeout(150_000); const errors: string[] = []; page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/lab'); await add(page, 'Original Barbecue Sauce', '1', '1'); await reset(page);
  const baseline = await position(page); const recordings = [];
  for (const [name, grams, expected, flow] of [['Original Barbecue Sauce', '25', '25', 'medium'], ['Real Mayonnaise', '50', '75', 'thick'], ['Yellow Mustard', '20', '95', 'thick'], ['Yellow Mustard', '10', '105', 'thick'], ['Paprika', '5', '110', 'dry']] as const) {
    if (name === 'Paprika') await page.getByRole('button', { name: 'Spices', exact: true }).click();
    await choose(page, name, grams);
    await page.evaluate(() => {
      const samples: { phase: string | null; stream: string | null; pose: string | null; grams: string[]; originError: number | null; landingError: number | null }[] = [];
      Object.assign(window, { finalPour: samples }); const deadline = performance.now() + 4500;
      function frame() {
        const svg = document.querySelector<SVGSVGElement>('.mixing-bowl')!, bottle = svg?.querySelector<SVGGElement>('[data-stage=animated-bottle]'), stream = svg?.querySelector<SVGGElement>('[data-layer=pouring-stream]');
        const path = stream?.querySelector<SVGPathElement>('path'), nozzle = bottle?.querySelector<SVGEllipseElement>('[data-layer=nozzle-treatment] ellipse');
        let originError = null, landingError = null;
        if (path && nozzle) {
          const start = path.getPointAtLength(0).matrixTransform(path.getScreenCTM()!), cap = new DOMPoint(nozzle.cx.baseVal.value, nozzle.cy.baseVal.value).matrixTransform(nozzle.getScreenCTM()!);
          originError = Math.hypot(start.x - cap.x, start.y - cap.y);
          const end = path.getPointAtLength(path.getTotalLength()), target = { x: Number(stream!.dataset.landingX), y: Number(stream!.dataset.landingY) };
          landingError = Math.hypot(end.x - target.x, end.y - target.y);
        }
        samples.push({ phase: document.querySelector('[data-pour-phase]')?.getAttribute('data-pour-phase') ?? null, stream: stream?.dataset.flow ?? null, pose: bottle?.getAttribute('transform') ?? null, grams: Array.from(svg?.querySelectorAll('[data-deposit]') ?? [], e => e.getAttribute('data-grams')!), originError, landingError });
        if (performance.now() < deadline) requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
    });
    await page.getByRole('button', { name: 'Add to Bowl', exact: true }).click();
    await expect(page.locator('[data-layer=pouring-stream]')).toBeVisible();
    await page.screenshot({ path: `${evidence}/pour-${expected}g.png` });
    await expect(page.getByRole('button', { name: 'Add to Bowl', exact: true })).toBeEnabled();
    await expect(total(page)).toHaveText(`${expected}g`);
    const samples = await page.evaluate(() => (window as unknown as { finalPour: { phase: string; stream: string; pose: string; grams: string[]; originError: number | null; landingError: number | null }[] }).finalPour);
    expect(samples.map(s => s.phase)).toEqual(expect.arrayContaining(['moving', 'tilting', 'pouring', 'returning']));
    expect(samples.some(s => s.stream === flow)).toBe(true);
    expect(new Set(samples.map(s => s.pose)).size).toBeGreaterThan(5);
    expect(new Set(samples.filter(s => s.phase === 'pouring').map(s => s.grams.join(','))).size).toBeGreaterThan(1);
    for (const sample of samples.filter(s => s.originError !== null)) { expect(sample.originError!).toBeLessThan(1); expect(sample.landingError!).toBeLessThan(1); }
    recordings.push({ name, grams, samples });
    const current = await position(page); expect(Math.abs(current.x - baseline.x)).toBeLessThanOrEqual(1); expect(Math.abs(current.y - baseline.y)).toBeLessThanOrEqual(1);
  }
  await expect(page.locator('.mixture-row')).toHaveCount(4); await capture(page, 'continuous-110g-unmixed');
  const signature = await page.getByTestId('flavor-analysis').getAttribute('data-analysis-signature');
  await page.getByTestId('nutrition-analysis').locator('summary').click();
  const nutrition = await page.locator('.nutrition-table').innerText(); await page.getByTestId('nutrition-analysis').locator('summary').click();
  const cost = await page.locator('.lab-action-cost').innerText();
  await page.getByRole('button', { name: 'Mix Sauce', exact: true }).click();
  await expect(page.locator('[data-stage=mixing-spoon]')).toBeVisible();
  await page.waitForTimeout(1400); await page.screenshot({ path: `${evidence}/continuous-110g-mixing.png` });
  await expect(status(page)).toHaveAttribute('data-mixing-status', 'mixed');
  await expect(total(page)).toHaveText('110g'); expect(await page.getByTestId('flavor-analysis').getAttribute('data-analysis-signature')).toBe(signature);
  expect(await page.locator('.lab-action-cost').innerText()).toBe(cost);
  await page.getByTestId('nutrition-analysis').locator('summary').click(); expect(await page.locator('.nutrition-table').innerText()).toBe(nutrition); await page.getByTestId('nutrition-analysis').locator('summary').click();
  await capture(page, 'continuous-110g-mixed');
  await page.getByRole('button', { name: 'Undo', exact: true }).click(); await expect(status(page)).toHaveAttribute('data-mixing-status', 'unmixed');
  await page.getByLabel('Mixing mode', { exact: true }).selectOption('manual'); await page.getByRole('button', { name: 'Mix Sauce', exact: true }).click();
  await expect(page.locator('[data-mix-phase]')).toHaveAttribute('data-mix-phase', 'stirring');
  const points = await page.locator('[data-stage=manual-stir-area]').evaluate((element: SVGEllipseElement) => {
    const matrix = element.getScreenCTM()!;
    return Array.from({ length: 72 }, (_, i) => { const angle = i / 50 * Math.PI * 2; const point = new DOMPoint(element.cx.baseVal.value + Math.cos(angle) * element.rx.baseVal.value * .8, element.cy.baseVal.value + Math.sin(angle) * element.ry.baseVal.value * .8).matrixTransform(matrix); return { x: point.x, y: point.y }; });
  });
  await page.mouse.move(points[0]!.x, points[0]!.y); await page.mouse.down(); for (const point of points.slice(1)) await page.mouse.move(point.x, point.y); await page.mouse.up();
  expect(Number(await page.getByRole('progressbar').getAttribute('aria-valuenow'))).toBeGreaterThan(35);
  await page.screenshot({ path: `${evidence}/manual-stir.png` });
  await page.getByRole('button', { name: 'Cancel Mixing', exact: true }).click(); await expect(status(page)).toHaveAttribute('data-mixing-status', 'unmixed'); await expect(total(page)).toHaveText('110g');
  await page.getByRole('button', { name: 'Mix Sauce', exact: true }).click(); await page.getByRole('button', { name: 'Finish Mixing', exact: true }).click();
  await expect(status(page)).toHaveAttribute('data-mixing-status', 'mixed');
  await page.getByRole('button', { name: 'Undo', exact: true }).click(); await page.getByRole('button', { name: 'Redo', exact: true }).click(); await page.reload();
  await expect(total(page)).toHaveText('110g'); await expect(status(page)).toHaveAttribute('data-mixing-status', 'mixed');
  expect(Math.abs((await position(page)).x)).toBeLessThanOrEqual(1); await reset(page); await capture(page, 'continuous-reset');
  writeFileSync(`${evidence}/pour-frame-measurements.json`, JSON.stringify(recordings, null, 2)); expect(errors).toEqual([]);
});

test('serving calculator preserves exact prices, confirmed currency changes, nutrition and focus', async ({ page }) => {
  test.setTimeout(70_000); await page.emulateMedia({ reducedMotion: 'reduce' }); await page.goto('/lab');
  await add(page, 'Real Mayonnaise', '50', '50'); await add(page, 'Regular Ketchup', '50', '100');
  await page.getByTestId('nutrition-analysis').locator('summary').click(); await expect(page.getByTestId('nutrition-row-energyKcal')).toContainText('361.9 kcal'); await expect(page.getByTestId('nutrition-row-proteinG')).toContainText('0.75 g');
  await page.getByTestId('nutrition-analysis').locator('summary').click();
  const trigger = page.locator('.lab-action-cost'); await trigger.click(); const dialog = page.getByRole('dialog'); await expect(dialog).toBeVisible();
  for(const [ingredient,price] of [['progress-product:mayonnaise','3.80'],['progress-product:ketchup','1.90']])await enterQuote(page,ingredient!,price!);
  await expect(page.getByTestId('cup-cost')).toContainText('$0.15');await expect(page.getByTestId('cost-per100')).toContainText('$0.75');await page.screenshot({path:`${evidence}/cost-dialog.png`});await page.keyboard.press('Escape');await expect(trigger).toBeFocused();await expect(trigger).toContainText('$0.15');
  await page.getByRole('button',{name:'Mix Sauce',exact:true}).click();await expect(status(page)).toHaveAttribute('data-mixing-status','mixed');await expect(trigger).toContainText('$0.15');
  await trigger.click();await dialog.getByRole('button',{name:/ILS/,exact:false}).click();await expect(dialog.getByRole('alert')).toBeVisible();await dialog.getByRole('button',{name:'Cancel',exact:true}).click();await expect(page.getByTestId('cup-cost')).toContainText('$0.15');await dialog.getByRole('button',{name:/ILS/,exact:false}).click();await dialog.getByRole('button',{name:'Clear prices & switch',exact:true}).click();await expect(page.getByTestId('cup-cost')).toContainText('2 missing');
  const invalid=dialog.locator('.cost-ingredient input').first();await invalid.fill('-1');await expect(invalid).toHaveAttribute('aria-invalid','true');
  await dialog.getByRole('button', { name: 'Close cost estimate', exact: true }).click(); await expect(trigger).toBeFocused();
  await expect(page.getByRole('button', { name: 'Chat with SauceLab AI', exact: true })).toBeEnabled(); await expect(page.getByRole('button', { name: /Optimize Recipe/ })).toBeEnabled();
});

test('calibrated fill at 25 100 200 400g and unknown label evidence remain honest', async ({ page }) => {
  test.setTimeout(75_000); await page.emulateMedia({ reducedMotion: 'reduce' }); await page.goto('/lab');
  let before = 0;
  for (const grams of [25, 100, 200, 400]) { await add(page, 'Original Barbecue Sauce', String(grams - before), String(grams)); await capture(page, `fill-${grams}g`); before = grams; }
  await reset(page); await add(page, 'Amba Sauce', '50', '50'); await add(page, 'Hot Chili Sauce', '50', '100');
  await page.locator('.analysis-allergens > summary').click(); await expect(page.locator('[data-allergen-evidence=conflicting_label]')).toBeVisible(); await expect(page.locator('.analysis-allergens')).toContainText('Hot Chili Sauce');
  await expect(page.locator('.analysis-allergen-warning')).toContainText('incomplete'); await page.getByTestId('nutrition-analysis').locator('summary').click();
  await expect(page.getByTestId('nutrition-analysis')).toContainText('unknown'); await capture(page, 'missing-label-evidence');
  await reset(page); await add(page, 'Mexicano Flavor', '25', '25'); await expect(page.locator('[data-sensory=sweetness]')).toContainText('Unknown'); await expect(page.locator('[data-sensory=sweetness] [role=meter]')).toHaveCount(0);
});

test('mobile touch stirring uses the photo ellipse, captures cancellation, completes either direction and releases scrolling', async ({ page, context }) => {
  test.setTimeout(75_000); await page.setViewportSize({ width: 390, height: 844 }); await page.goto('/lab');
  await add(page, 'Original Barbecue Sauce', '25', '25'); await add(page, 'Real Mayonnaise', '50', '75');
  await page.getByLabel('Mixing mode', { exact: true }).selectOption('manual'); await page.getByRole('button', { name: 'Mix Sauce', exact: true }).click();
  await expect(page.locator('[data-mix-phase]')).toHaveAttribute('data-mix-phase', 'stirring');
  const circle = await page.locator('[data-stage=manual-stir-area]').evaluate((element: SVGEllipseElement) => {
    const matrix = element.getScreenCTM()!;
    return Array.from({ length: 81 }, (_, i) => { const angle = i / 50 * Math.PI * 2; const point = new DOMPoint(element.cx.baseVal.value + Math.cos(angle) * element.rx.baseVal.value * .8, element.cy.baseVal.value + Math.sin(angle) * element.ry.baseVal.value * .8).matrixTransform(matrix); return { x: point.x, y: point.y, id: 1 }; });
  });
  const y = await page.evaluate(() => scrollY), session = await context.newCDPSession(page);
  await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [circle[0]!] });
  const stationary = await page.getByRole('progressbar').getAttribute('aria-valuenow'); await page.waitForTimeout(200); await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', stationary!);
  for (const point of circle.slice(1, 71)) { await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [point] }); await page.waitForTimeout(16); }
  expect(Number(await page.getByRole('progressbar').getAttribute('aria-valuenow'))).toBeGreaterThan(35); expect(await page.evaluate(() => scrollY)).toBe(y);
  await page.screenshot({ path: `${evidence}/manual-touch-mobile.png` });
  await session.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
  const reversed = [...circle].reverse(); await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [reversed[0]!] });
  for (const point of reversed.slice(1)) { await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [point] }); await page.waitForTimeout(16); }
  await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await session.detach();
  await expect(status(page)).toHaveAttribute('data-mixing-status', 'mixed'); await expect(total(page)).toHaveText('75g'); await expect(page.locator('.mixing-bowl')).not.toHaveClass(/is-manual/);
  await page.mouse.move(20, 750); await page.mouse.wheel(0, 400); await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(y);
});
