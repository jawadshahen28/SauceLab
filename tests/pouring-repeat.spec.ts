import { test, expect, type Page } from '@playwright/test';

interface Sample { phase: string | undefined; transform: string | null; flow: string | null; progress: number; grams: string[]; particles: number }
declare global { interface Window { pourRecording: { done: boolean; samples: Sample[] } } }

// Native clicks and real browser frames are essential: direct element.click() and
// a mocked clock masked the Motion layout microtask/paint starvation regression.
test.use({ reducedMotion: 'no-preference', video: 'on' });

async function select(page: Page, name: string, grams: string) {
  await page.getByRole('button', { name: `Select ${name}`, exact: true }).click();
  await expect(page.locator('.selected-bottle-stage h2')).toHaveText(name);
  await expect(page.getByRole('button', { name: 'Add to Bowl', exact: true })).toBeEnabled();
  await page.getByLabel('Quantity (g)', { exact: true }).fill(grams);
}

async function pour(page: Page, name: string, grams: string, expectedTotal: string, flow: string, doubleClick = false) {
  await select(page, name, grams);
  await page.evaluate(() => {
    const recording: Window['pourRecording'] = { done: false, samples: [] };
    window.pourRecording = recording;
    const deadline = performance.now() + 8000;
    let started = false;
    function sample() {
      const progress = document.querySelector('[role=progressbar]');
      if (progress) started = true;
      if (started) recording.samples.push({
        phase: document.querySelector<HTMLElement>('[data-pour-phase]')?.dataset.pourPhase,
        transform: document.querySelector('[data-stage=animated-bottle]')?.getAttribute('transform') ?? null,
        flow: document.querySelector('[data-layer=pouring-stream]')?.getAttribute('data-flow') ?? null,
        progress: Number(progress?.getAttribute('aria-valuenow') ?? 100),
        grams: Array.from(document.querySelectorAll('[data-deposit]'), (element) => element.getAttribute('data-grams')!),
        particles: document.querySelectorAll('[data-layer=pouring-stream] ellipse').length,
      });
      recording.done = (started && !progress) || performance.now() >= deadline;
      if (!recording.done) requestAnimationFrame(sample);
    }
    requestAnimationFrame(sample);
  });
  const add = page.getByRole('button', { name: 'Add to Bowl', exact: true });
  if (doubleClick) await add.dblclick({ delay: 20 });
  else await add.click();
  await page.waitForFunction(() => window.pourRecording.done);
  const samples = await page.evaluate(() => window.pourRecording.samples);
  await test.info().attach(`${name}-${grams}-painted-frames`, { body: JSON.stringify(samples), contentType: 'application/json' });
  expect(samples.map((sample) => sample.phase), `${name}: visible movement, tilt, pour and return`).toEqual(expect.arrayContaining(['moving', 'tilting', 'pouring', 'returning', 'completed']));
  expect(samples.some((sample) => sample.flow === flow), `${name}: stream/particles`).toBe(true);
  if (flow === 'dry') expect(samples.some((sample) => sample.particles === 18)).toBe(true);
  expect(new Set(samples.map((sample) => sample.transform)).size, `${name}: changing bottle pose`).toBeGreaterThan(5);
  expect(samples.some((sample) => sample.progress > 10 && sample.progress < 90)).toBe(true);
  expect(new Set(samples.filter((sample) => sample.phase === 'pouring').map((sample) => sample.grams.join(','))).size, `${name}: gradual deposits`).toBeGreaterThan(1);
  await expect(page.locator('[data-stage=animated-bottle]')).toHaveAttribute('transform', /rotate\(0\)/);
  await expect(page.locator('[data-layer=pouring-stream]')).toHaveCount(0);
  await expect(page.locator('[aria-busy=true]')).toHaveCount(0);
  await expect(add).toBeEnabled();
  await expect(page.getByTestId('mixture-total')).toHaveText(expectedTotal);
  // Include the idle interval present when a person chooses the next ingredient.
  await page.waitForTimeout(350);
}

for (const [width, height] of [[1440, 900], [390, 844]] as const) {
  test(`five consecutive real-time pours at ${width}px finish at exactly 110g`, async ({ page }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width, height });
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => { if (message.type() === 'error' && !message.text().includes('401')) errors.push(message.text()); });
    await page.goto('/lab');
    await expect(page.getByTestId('mixture-total')).toHaveText('0g');
    expect(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(false);
    // Exercise the actual reset UI before the uninterrupted five-pour sequence.
    await select(page, 'Original Barbecue Sauce', '1');
    await page.getByRole('button', { name: 'Add to Bowl', exact: true }).click();
    await page.getByRole('button', { name: 'Finish Pour', exact: true }).click();
    await page.getByRole('button', { name: 'Reset Lab', exact: true }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Reset Lab', exact: true }).click();
    await expect(page.getByTestId('mixture-total')).toHaveText('0g');
    await pour(page, 'Original Barbecue Sauce', '25', '25g', 'medium');
    await pour(page, 'Real Mayonnaise', '50', '75g', 'thick');
    await pour(page, 'Yellow Mustard', '20', '95g', 'thick');
    await pour(page, 'Yellow Mustard', '10', '105g', 'thick');
    await page.getByRole('button', { name: 'Spices', exact: true }).click();
    await pour(page, 'Paprika', '5', '110g', 'dry');
    await expect(page.locator('.mixture-row')).toHaveCount(4);
    await expect(page.locator('[data-deposit="progress-product:mustard"]')).toHaveAttribute('data-grams', '30.00');
    await page.evaluate(() => { if (document.activeElement instanceof HTMLElement) document.activeElement.blur(); window.scrollTo({ top: 0, behavior: 'instant' }); });
    await page.screenshot({ path: `test-results/pour-0071-${width}-110g.png`, fullPage: true });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect(errors).toEqual([]);
  });
}

test('Finish Pour, undo, reset and rapid double-click each leave the next real-time pour usable', async ({ page }) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/lab');
  await select(page, 'Original Barbecue Sauce', '25');
  await page.getByRole('button', { name: 'Add to Bowl', exact: true }).click();
  await page.getByRole('button', { name: 'Finish Pour', exact: true }).click();
  await pour(page, 'Real Mayonnaise', '50', '75g', 'thick');
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await pour(page, 'Yellow Mustard', '20', '45g', 'thick');
  await page.getByRole('button', { name: 'Reset Lab', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Reset Lab', exact: true }).click();
  await page.getByRole('button', { name: 'Extras', exact: true }).click();
  await pour(page, 'Honey', '5', '5g', 'thick', true);
  await pour(page, 'Water', '10', '15g', 'light');
  await page.getByRole('button', { name: 'Progress', exact: true }).click();
  await pour(page, 'Yellow Mustard', '20', '35g', 'thick');
  await expect(page.locator('.mixture-row')).toHaveCount(3);
});
