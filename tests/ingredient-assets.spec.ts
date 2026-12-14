import {grantAssistantConsent} from './helpers/assistant-consent.js';
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { proposedSupportingIngredients, seedProducts } from '@saucelab/shared';
import { supportingIngredientImages } from '../client/src/features/lab/ingredientAssets.js';
import { fixtureProposal } from './fixtures/assistant.js';

const output = 'docs/screenshots/ingredient-assets';
for (const language of ['en', 'ar', 'tr']) test(`approved ingredient images across Products, Lab and addition in ${language}`, async ({ page }) => {
  test.setTimeout(120_000);
  const copy = JSON.parse(readFileSync(`client/src/locales/${language}/translation.json`, 'utf8'));
  const errors: string[] = []; page.on('pageerror', error => errors.push(error.message));
  await page.route('**/api/products', route => route.fulfill({ json: { data: seedProducts, meta: { count: 10, total: 10, source: 'mongodb' } } }));
  await page.addInitScript(lang => localStorage.setItem('saucelab.language', lang), language);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 1000 });
    await page.goto('/products');
    await expect(page.locator('.supporting-tile img')).toHaveCount(12);
    expect(await page.locator('.supporting-tile img').evaluateAll(images => images.map(img => img.getAttribute('src')))).toEqual(proposedSupportingIngredients.map(item => supportingIngredientImages[item.nameKey]));
    await expect(page.locator('.supporting-tile-fallback')).toHaveCount(0);
    await page.locator('.supporting-tile img').evaluateAll(images => Promise.all(images.map(image => (image as HTMLImageElement).decode())));
    expect(await page.locator('.supporting-tile img').evaluateAll(images => images.every(img => getComputedStyle(img).objectFit === 'contain' && getComputedStyle(img).backgroundColor === 'rgba(0, 0, 0, 0)'))).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: `${output}/products-${language}-${width}.png`, fullPage: true });
    await page.locator('.supporting-section').screenshot({ path: `${output}/products-ingredients-${language}-${width}.png` });
    await page.goto('/lab');
    await expect(page.locator('.lab-categories')).toBeVisible();
    await expect(page.getByRole('button', { name: copy.lab.categoriesLabels.spices, exact: true })).toBeEnabled();
    for (const group of ['spices', 'extras'] as const) {
      await page.getByRole('button', { name: copy.lab.categoriesLabels[group], exact: true }).click();
      const items = proposedSupportingIngredients.filter(item => item.category === (group === 'spices' ? 'spice' : 'extra-ingredient'));
      for (const ingredient of items) {
        const shelf = page.locator(`[data-ingredient="supporting-ingredient:${ingredient.id}"]`);
        await expect(shelf.locator('img')).toHaveAttribute('src', supportingIngredientImages[ingredient.nameKey]);
        await shelf.click();
        await expect(page.locator('.lab-selected-label img')).toHaveAttribute('src', supportingIngredientImages[ingredient.nameKey]);
        await expect(page.locator('[data-stage="animated-bottle"] img')).toHaveAttribute('src', supportingIngredientImages[ingredient.nameKey]);
        if (width === 1440) {
          await page.getByLabel(copy.lab.quantity, { exact: true }).fill('1');
          await page.getByRole('button', { name: copy.lab.addToBowl, exact: true }).click();
          await expect(page.locator(`[data-mixture-ingredient="supporting-ingredient:${ingredient.id}"] img`)).toHaveAttribute('src', supportingIngredientImages[ingredient.nameKey]);
        }
      }
      await page.locator('.bottle-shelf img').evaluateAll(images => Promise.all(images.map(image => (image as HTMLImageElement).decode())));
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({ path: `${output}/lab-${group}-${language}-${width}.png`, fullPage: true });
    }
    await expect(page.locator('html')).toHaveAttribute('dir', language === 'ar' ? 'rtl' : 'ltr');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
  expect(errors).toEqual([]);
});

test('all twelve approved cutouts remain visible during real addition animation without moving the bowl', async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.clock.install();
  await page.goto('/lab?product=barbecue');
  await expect(page.getByRole('button', { name: 'Add to Bowl', exact: true })).toBeEnabled();
  await page.clock.pauseAt(new Date());
  const initial = await page.locator('.mixing-bowl').boundingBox();
  for (const ingredient of proposedSupportingIngredients) {
    await page.getByRole('button', { name: ingredient.category === 'spice' ? 'Spices' : 'Extras', exact: true }).click();
    await page.locator(`[data-ingredient="supporting-ingredient:${ingredient.id}"]`).click();
    await page.getByLabel('Quantity (g)', { exact: true }).fill('2');
    await page.getByRole('button', { name: 'Add to Bowl', exact: true }).evaluate((button: HTMLButtonElement) => button.click());
    await page.clock.runFor(1000);
    const animated = page.locator('[data-stage="animated-bottle"] img');
    await expect(animated).toHaveAttribute('src', supportingIngredientImages[ingredient.nameKey]);
    await expect(animated).toHaveCSS('object-fit', 'contain');
    await expect(animated).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    expect(await page.locator('.mixing-bowl').boundingBox()).toEqual(initial);
    await expect(page.locator('[data-layer="pouring-stream"]')).toBeVisible();
    if (ingredient.nameKey === 'paprika' || ingredient.nameKey === 'water') await page.screenshot({ path: `${output}/addition-${ingredient.nameKey}.png` });
    await page.getByRole('button', { name: 'Finish Pour', exact: true }).click();
  }
  await expect(page.getByTestId('mixture-total')).toHaveText('24g');
});

test('recipe proposal previews share all twelve ingredient cutouts', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.route('**/api/ai/status', route => route.fulfill({ json: { data: { configured: true, provider: 'isolated-asset-test' } } }));
  await page.route('**/api/ai/chat', route => route.fulfill({ json: { data: { message: 'Isolated visual fixture.', proposals: [{ ...fixtureProposal, entries: proposedSupportingIngredients.map(item => ({ ingredientId: item.id, sourceType: 'supporting-ingredient', grams: 1 })), totalGrams: 12 }] } } }));
  await page.goto('/lab?assistant=chat');
  await grantAssistantConsent(page);
  await page.getByLabel('Your message', { exact: true }).fill('Isolated ingredient image test');
  await page.getByRole('button', { name: 'Send', exact: true }).click();
  await expect(page.locator('.assistant-recipe-ingredients img')).toHaveCount(12);
  expect(await page.locator('.assistant-recipe-ingredients img').evaluateAll(images => images.map(image => image.getAttribute('src')))).toEqual(proposedSupportingIngredients.map(item => supportingIngredientImages[item.nameKey]));
  await page.screenshot({ path: `${output}/recipe-ingredients.png`, fullPage: true });
});
