import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

for (const lang of ['en', 'ar', 'tr']) test(`Products feature strip is compact, aligned and localized in ${lang}`, async ({ page }) => {
  const copy = JSON.parse(readFileSync(`client/src/locales/${lang}/translation.json`, 'utf8'));
  await page.addInitScript(language => localStorage.setItem('saucelab.language', language), lang);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/products');
  await expect(page.locator('.catalog-benefits h3')).toHaveText([copy.catalog.redesign.qualityTitle, copy.catalog.redesign.versatileTitle, copy.catalog.redesign.innovationTitle]);
  await expect(page.locator('.catalog-benefits-heading em')).toHaveText('Progress');
  await expect(page.locator('.catalog-benefits-heading > svg')).toHaveCount(1);
  await expect(page.locator('.catalog-benefits button,.catalog-benefits a')).toHaveCount(0);
  await expect(page.locator('html')).toHaveAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr');
  for (const width of [1920, 1440, 1366, 768, 390]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
    const cards = await page.locator('.catalog-benefits article').evaluateAll(elements => elements.map(element => {
      const b = element.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height };
    }));
    expect(Math.max(...cards.map(card => card.w)) - Math.min(...cards.map(card => card.w))).toBeLessThan(1);
    expect(Math.max(...cards.map(card => card.h)) - Math.min(...cards.map(card => card.h))).toBeLessThan(1);
    expect(cards[0]!.y === cards[2]!.y).toBe(width > 650);
    if (width > 650) expect(cards[0]!.x > cards[1]!.x).toBe(lang === 'ar');
    expect(await page.locator('.catalog-benefits h2,.catalog-benefits h3,.catalog-benefits p').evaluateAll(elements => elements.every(el => el.scrollWidth <= el.clientWidth + 1))).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
});
