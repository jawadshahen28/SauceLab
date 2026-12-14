import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { seedProducts } from '@saucelab/shared';

for (const lang of ['en', 'ar', 'tr']) {
  test(`Home polish: ${lang} responsive cards, images, language persistence and routes`, async ({ page }) => {
    test.setTimeout(90_000);
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.route('**/api/products', route => route.fulfill({ json: { data: seedProducts, meta: { count: 10, total: 10, source: 'mongodb' } } }));
    await page.route('**/api/auth/me', route => route.fulfill({ status: 401, json: { error: { code: 'UNAUTHENTICATED' } } }));
    await page.goto('/');
    await page.evaluate(language => localStorage.setItem('saucelab.language', language), lang);
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('lang', lang);
    await expect(page.locator('html')).toHaveAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr');
    await expect(page.locator('.home-hero-bowl')).toHaveCount(0);
    await expect(page.locator('.process-step')).toHaveCount(4);
    await expect(page.locator('.audience-card')).toHaveCount(2);
    await expect(page.locator('.home-lower .outlined-label')).toHaveCount(0);
    for (const width of [1920, 1440, 1366, 768, 390]) {
      await page.setViewportSize({ width, height: 900 });
      await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
      await page.locator('img').evaluateAll(images => Promise.all(images.map(image => { if (!(image instanceof HTMLImageElement)) throw new Error('Expected image'); image.loading = 'eager'; return image.decode(); })));
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), { message: `${lang} ${width}px has no horizontal overflow` }).toBe(true);
      const cards = await page.locator('.process-step').evaluateAll(elements => elements.map(element => {
        const r = element.getBoundingClientRect(); return { x: r.x, y: r.y, right: r.right, bottom: r.bottom };
      }));
      expect(cards[0]!.y === cards[1]!.y).toBe(width > 600);
      expect(cards[0]!.y === cards[2]!.y).toBe(width > 1100);
      if (width > 600) expect(cards[0]!.x > cards[1]!.x).toBe(lang === 'ar');
      for (const card of cards) expect(card.right).toBeLessThanOrEqual(width + 1);
      expect(await page.locator('.home-lower h2,.home-lower h3,.home-lower p,.home-lower li,.home-lower a').evaluateAll(elements => elements.every(el => el.scrollWidth <= el.clientWidth + 1))).toBe(true);
    }
    for (const link of await page.locator('.audience-card a,.final-cta a').all()) await expect(link).toHaveAttribute('href', '/lab');
    await page.locator('.final-cta a').click();
    await expect(page).toHaveURL('/lab');
    await expect(page.locator('.home-page')).toHaveCount(0, { timeout: 20_000 });
    await expect(page.locator('.mixing-bowl')).toBeVisible();
    // Home footer rules must stop applying when navigating away.
    await expect(page.locator('.site-footer')).toHaveCSS('background-color', 'rgb(12, 18, 14)');
    expect(errors).toEqual([]);
  });
}

test('Home translation key sets remain aligned', () => {
  const keys = (object: Record<string, unknown>, prefix = ''): string[] => Object.entries(object).flatMap(([key, value]) => value && typeof value === 'object' ? keys(value as Record<string, unknown>, `${prefix}${key}.`) : [`${prefix}${key}`]).sort();
  const resources = ['en', 'ar', 'tr'].map(lang => JSON.parse(readFileSync(`client/src/locales/${lang}/translation.json`, 'utf8')) as Record<string, unknown>);
  expect(keys(resources[1]!)).toEqual(keys(resources[0]!));
  expect(keys(resources[2]!)).toEqual(keys(resources[0]!));
});
