import { test, expect } from '@playwright/test';
import { seedProducts } from '@saucelab/shared';

for (const [lang, label] of [['en', 'About Progress'], ['ar', 'عن شركة بروغريس'], ['tr', 'Progress Hakkında']] as const) {
  test(`About Progress ${lang}: localized content, assets, navigation and responsive layout`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/api/**', route => {
      if (new URL(route.request().url()).pathname === '/api/products') return route.fulfill({ json: { data: seedProducts, meta: { count: 10, total: 10, source: 'mongodb' } } });
      return route.fulfill({ status: 503, json: { error: { code: 'SERVICE_UNAVAILABLE' } } });
    });
    await page.addInitScript(language => localStorage.setItem('saucelab.language', language), lang);
    await page.goto('/about-progress');
    await expect(page.locator('html')).toHaveAttribute('lang', lang);
    await expect(page.locator('html')).toHaveAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(label);
    await expect(page.locator('.ap-turkey .ap-planned')).toBeVisible();
    await expect(page.locator('.ap-hero-bottles img')).toHaveCount(5);
    for (const image of await page.locator('.ap-hero-bottles img, .ap-logo').all()) {
      expect(await image.evaluate((node: HTMLImageElement) => node.complete && node.naturalWidth > 0)).toBe(true);
    }
    const navLabel = lang === 'ar' ? 'عن بروغريس' : label;
    await expect(page.locator('header a[href="/about-progress"]')).toHaveText(navLabel);
    await expect(page.locator('footer a[href="/about-progress"]')).toHaveText(navLabel);
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 900 });
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await expect(page.locator('.ap-turkey')).toBeVisible();
      if ((lang === 'en' && width === 1440) || (lang === 'ar' && width === 390)) {
        await page.screenshot({ path: `docs/screenshots/about-progress-v2/${lang}-${width}.png`, fullPage: true });
      }
    }
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('lang', lang);
    expect(errors).toEqual([]);
  });
}
