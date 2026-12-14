import { test, expect } from '@playwright/test';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { analyzeMixture } from '@saucelab/shared';
import { fixtureMyLab, thumbnailRecipes } from './fixtures/my-lab-final.js';
import { formatFlavorScore } from '../client/src/features/my-lab/formatFlavorScore.js';
const before = process.env.MY_LAB_FINAL_PHASE === 'before';
const root = 'docs/screenshots/my-lab-final'; mkdirSync(root, { recursive: true }); mkdirSync('.cache/my-lab-final', { recursive: true });
for (const lang of ['en', 'ar', 'tr']) test(`My Lab final visuals ${lang}`, async ({ page }) => {
  test.setTimeout(90_000);
  const fixture = await fixtureMyLab(page, lang);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/my-lab'); await expect(page.locator('.ml-recipe')).toHaveCount(6);
  for (const width of [1440, 768, 390]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 1000 });
    await page.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.images].map(i => i.decode())); window.scrollTo(0, 0); });
    const controls = await page.locator('.ml-page button').evaluateAll(els => els.map(e => { const b = e.getBoundingClientRect(); return { label: e.textContent, aria: e.getAttribute('aria-label'), x: b.x, y: b.y, w: b.width, h: b.height }; }));
    const baseline = `.cache/my-lab-final/controls-${lang}-${width}.json`;
    if (before) writeFileSync(baseline, JSON.stringify(controls));
    else if (existsSync(baseline)) expect(controls).toEqual(JSON.parse(readFileSync(baseline, 'utf8')));
    await page.screenshot({ path: `${root}/${before ? 'before' : 'after'}-${lang}-${width}.png`, fullPage: true });
    for (const [name, selector] of [['header', before ? '.ml-hero-products' : '.ml-product-cluster--header'], ['restaurant', before ? '.ml-display' : '.ml-product-cluster--restaurant'], ['recipes', '.ml-recipes']] as const) await page.locator(selector).screenshot({ path: `${root}/${before ? 'before' : 'after'}-${lang}-${width}-${name}.png` });
    await expect(page.locator('html')).toHaveAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr');
    const overflow = await page.evaluate(() => Math.max(0, document.documentElement.scrollWidth - innerWidth));
    const overflowFile = `.cache/my-lab-final/overflow-${lang}-${width}.json`;
    if (before) writeFileSync(overflowFile, JSON.stringify(overflow));
    else expect(overflow).toBeLessThanOrEqual(JSON.parse(readFileSync(overflowFile, 'utf8')));
    if (!before) {
      const colors = await page.locator('.ml-dynamic-thumbnail').evaluateAll(els => els.map(e => e.getAttribute('data-estimated-color')));
      expect(colors).toEqual(thumbnailRecipes.map(r => analyzeMixture({ entries: r.entries }).color.color ?? 'unknown'));
      expect(new Set(colors.slice(0, 5)).size).toBe(5);
      expect(await page.locator('.ml-dynamic-thumbnail').evaluateAll(els => els.every(el => { const r = el.getBoundingClientRect(), parent = el.parentElement!.getBoundingClientRect(); return r.x >= parent.x && r.right <= parent.right && r.y >= parent.y && r.bottom <= parent.bottom; }))).toBe(true);
      expect(fixture.requests.some(r => r.includes('/api/ai/chat'))).toBe(false);
    }
  }
});

test('presentation score rounding preserves internal precision', () => {
  for (const [value, expected] of [[3.833, '3.8'], [2.714, '2.7'], [1.842, '1.8'], [5, '5']] as const) expect(formatFlavorScore(value, 'en')).toBe(expected);
  expect(formatFlavorScore(null, 'ar')).toBe('—');
  const analysis = analyzeMixture({ entries: thumbnailRecipes[4]!.entries });
  const score = analysis.sensory.sweetness.score;
  formatFlavorScore(score, 'tr');
  expect(analysis.sensory.sweetness.score).toBe(score);
  expect(analyzeMixture({ entries: [...thumbnailRecipes[4]!.entries].reverse() }).color.color).toBe(analysis.color.color);
});

test('existing recipes, metadata editing, duplication and changed quantities derive consistent previews', async ({ page }) => {
  const fixture = await fixtureMyLab(page); await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/my-lab'); await expect(page.locator('.ml-recipe')).toHaveCount(6);
  const first = page.locator('.ml-recipe').first(), original = await first.locator('.ml-dynamic-thumbnail').getAttribute('data-estimated-color');
  await first.locator('.ml-overflow summary').click(); await first.getByRole('button', { name: 'Edit recipe', exact: true }).click();
  await page.getByRole('dialog').getByLabel('Name', { exact: true }).fill('Renamed fixture');
  await page.getByRole('dialog').getByRole('button', { name: 'Save recipe', exact: true }).click();
  await expect(first.locator('h3')).toHaveText('Renamed fixture');
  await expect(first.locator('.ml-dynamic-thumbnail')).toHaveAttribute('data-estimated-color', original!);
  await first.getByRole('button', { name: 'Duplicate', exact: true }).click();
  await expect(page.locator('.ml-recipe')).toHaveCount(7);
  const duplicate = page.locator('.ml-recipe').filter({ has: page.getByRole('heading', { name: 'Renamed fixture copy', exact: true }) });
  await expect(duplicate.locator('.ml-dynamic-thumbnail')).toHaveAttribute('data-estimated-color', original!);
  // Composition is intentionally immutable in My Lab metadata editing. Simulate
  // changed persisted quantities on refetch without introducing an edit feature.
  const entries = [{ ingredientId: 'mayonnaise', sourceType: 'progress-product' as const, grams: 10 }, { ingredientId: 'hot-chili', sourceType: 'progress-product' as const, grams: 90 }];
  fixture.replaceEntries(0, entries); await page.reload();
  await expect(page.locator('.ml-recipe').first().locator('.ml-dynamic-thumbnail')).toHaveAttribute('data-estimated-color', analyzeMixture({ entries }).color.color!);
  await expect(page.locator('.ml-recipe').filter({ has: page.getByRole('heading', { name: 'Renamed fixture copy', exact: true }) }).locator('.ml-dynamic-thumbnail')).toHaveAttribute('data-estimated-color', original!);
  await page.locator('.ml-recipe').first().getByRole('button', { name: 'Compare', exact: true }).click();
  await page.getByRole('dialog').getByRole('combobox').selectOption(thumbnailRecipes[1]!.id);
  const actual = await page.locator('.ml-dialog table').first().locator('td').allTextContents();
  expect(actual.every(value => value === '—' || /^\d+(?:\.\d)?$/.test(value))).toBe(true);
  await page.screenshot({ path: `${root}/comparison-rounded.png`, fullPage: true });
});

test('live catalog fallback stays honest and retry restores a valid catalog', async ({ page }) => {
  await fixtureMyLab(page);
  await page.route('**/api/products', route => route.abort('connectionrefused'));
  await page.goto('/my-lab'); await expect(page.locator('.source-fallback')).toBeVisible();
  await page.unroute('**/api/products');
  await page.locator('.source-fallback button').click();
  await expect(page.locator('.catalog-source-notice')).toHaveCount(0);
});
