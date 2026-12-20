import { mkdirSync, readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import { addIngredient, createDraft, serializeMixture } from '@saucelab/shared';

const phase = process.env.V2_010_PHASE === 'before' ? 'before' : 'after';
const evidence = 'docs/screenshots/v2-010';
mkdirSync(evidence, { recursive: true });
const draft = addIngredient(addIngredient(createDraft(), { ingredientId: 'barbecue', sourceType: 'progress-product', grams: 60 }), { ingredientId: 'mayonnaise', sourceType: 'progress-product', grams: 40 });

async function showPhase(page: import('@playwright/test').Page) {
  if (phase !== 'before') return;
  await page.evaluate(() => {
    const style = [...document.querySelectorAll<HTMLStyleElement>('style')].find(node => node.textContent?.includes('V2-010: readability'));
    if (!style) throw new Error(`Cannot locate the pre-polish Lab stylesheet: ${[...document.querySelectorAll('style')].map(node => node.getAttribute('data-vite-dev-id')).join(',')}`);
    style.textContent = style.textContent.split('/* V2-010:')[0]!;
  });
}

for (const language of ['en', 'ar', 'tr']) {
  for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    test(`${language} ${viewport.width}px Lab, assistant and optimization readability`, async ({ page }) => {
      const copy = JSON.parse(readFileSync(`client/src/locales/${language}/translation.json`, 'utf8'));
      await page.setViewportSize(viewport);
      await page.addInitScript(value => localStorage.setItem('saucelab.language', value), language);
      await page.addInitScript(value => localStorage.setItem('saucelab.lab.v1.guest', value), serializeMixture({ past: [], present: draft, future: [] }));
      await page.route('**/api/ai/status', route => route.fulfill({ json: { data: { configured: true, provider: 'isolated-ui-test' } } }));
      await page.goto('/lab');
      await expect(page.locator('.flavor-analysis')).toBeVisible();
      await showPhase(page);
      await expect(page.locator('html')).toHaveAttribute('dir', language === 'ar' ? 'rtl' : 'ltr');
      await page.locator('.flavor-analysis').screenshot({ path: `${evidence}/${phase}-lab-${language}-${viewport.width}.png` });
      if (phase === 'after') expect(await page.locator('.sensory-detail > summary').first().evaluate(node => getComputedStyle(node).fontSize)).toBe('0px');
      await page.getByRole('button', { name: copy.assistant.chat, exact: true }).click();
      await expect(page.locator('.assistant-welcome')).toBeVisible();
      await page.locator('.assistant-drawer').screenshot({ path: `${evidence}/${phase}-ai-${language}-${viewport.width}.png` });
      await page.goto('/lab?assistant=chat&optimize=1');
      await expect(page.locator('.assistant-smart-optimize')).toBeVisible();
      await showPhase(page);
      await page.locator('.assistant-conversation').evaluate(node => { node.scrollTop = 0; });
      await page.locator('.assistant-drawer').screenshot({ path: `${evidence}/${phase}-optimize-${language}-${viewport.width}.png` });
      await page.locator('.smart-advanced > summary').click();
      await page.locator('.smart-advanced').scrollIntoViewIfNeeded();
      await page.locator('.assistant-drawer').screenshot({ path: `${evidence}/${phase}-advanced-${language}-${viewport.width}.png` });
      if (phase === 'after') {
        const audit = await page.evaluate(() => {
          const targets = ['.analysis-heading h2', '.sensory-row strong', '.sensory-row small', '.analysis-note', '.assistant-brand h2', '.assistant-smart-optimize h3', '.smart-goal strong', '.smart-goal small', '.smart-advanced > summary', '.assistant-planning-fields label'];
          return targets.flatMap(selector => [...document.querySelectorAll<HTMLElement>(selector)].filter(element => element.getClientRects().length).map(element => ({ selector, color: getComputedStyle(element).color, size: parseFloat(getComputedStyle(element).fontSize) })));
        });
        expect(audit.length).toBeGreaterThan(8);
        expect(audit.filter(item => item.size < 12)).toEqual([]);
        const luminance = (color: string) => {
          const channels = color.match(/[\d.]+/g)?.slice(0, 3).map(Number) ?? [];
          const linear = channels.map(value => { const unit = value / 255; return unit <= 0.04045 ? unit / 12.92 : ((unit + 0.055) / 1.055) ** 2.4; });
          return linear[0]! * 0.2126 + linear[1]! * 0.7152 + linear[2]! * 0.0722;
        };
        const background = luminance('rgb(255, 248, 240)');
        expect(audit.filter(item => { const foreground = luminance(item.color); return (Math.max(background, foreground) + 0.05) / (Math.min(background, foreground) + 0.05) < 4.5; })).toEqual([]);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      }
    });
  }
}
