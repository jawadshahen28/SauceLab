import { expect, test } from '@playwright/test';
import { seedProducts } from '@saucelab/shared';
import type { Page } from '@playwright/test';

async function add(page: Page, name: string, grams: string) {
  await page.getByRole('button', { name: `Select ${name}`, exact: true }).click();
  await expect(page.locator('.selected-bottle-stage h2')).toHaveText(name);
  const quantity = page.getByLabel('Quantity (g)', { exact: true });
  await quantity.fill(grams);
  await expect(quantity).toHaveValue(grams);
  await page.getByRole('button', { name: 'Add to Bowl', exact: true }).click();
  await expect(page.locator('.lab-animation-stage')).toHaveAttribute('data-pour-phase', 'completed');
}

async function useSeedCatalog(page: Page) {
  await page.route('**/api/products', (route) => route.fulfill({
    json: { data: seedProducts, meta: { count: 10, total: 10, source: 'mongodb' } }
  }));
}

test('product details show supplied nutrition provenance and preserve conflicting Amba labels', async ({ page }) => {
  await useSeedCatalog(page);
  await page.goto('/products/mayonnaise');
  const information = page.locator('.product-information');
  await expect(information.locator('.product-nutrition-data')).toContainText('608.8 kcal');
  await expect(information.locator('.product-nutrition-data')).toContainText('Unknown / not supplied');
  await expect(information.locator('.product-nutrition-data')).toContainText('Not supplied');
  await expect(information.locator('.product-ingredient-label')).toContainText('mustard');
  await expect(information.locator('.product-allergen-evidence')).toContainText('No formal contains or may-contain declaration');

  await page.goto('/products/amba');
  const amba = page.locator('.product-information');
  await expect(amba.locator('.product-ingredient-label')).toHaveCount(2);
  await expect(amba.locator('.product-ingredient-label').nth(0)).toContainText('Arabic label');
  await expect(amba.locator('.product-ingredient-label').nth(1)).toContainText('English label');
  await expect(amba.locator('.information-grid')).toContainText('conflict');
  await expect(amba.locator('.product-allergen-evidence')).toContainText('Treat this as a precautionary warning');
});

test('Lab nutrition follows recipe edits and history, ignores mixing, and clears on reset', async ({ page }) => {
  test.setTimeout(60_000);
  await useSeedCatalog(page);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/lab');
  await expect(page.locator('.shelf-ingredient')).toHaveCount(10);
  await expect(page.getByTestId('nutrition-analysis')).toBeVisible();
  await page.getByTestId('nutrition-analysis').locator('summary').click();

  await add(page, 'Real Mayonnaise', '50');
  await add(page, 'Regular Ketchup', '50');
  await expect(page.getByTestId('mixture-total')).toHaveText('100g');
  const energy = page.getByTestId('nutrition-row-energyKcal');
  const protein = page.getByTestId('nutrition-row-proteinG');
  await expect(energy).toContainText('361.9 kcal');
  await expect(page.getByTestId('nutrition-row-carbohydratesG')).toContainText('16.13 g');
  await expect(page.getByTestId('nutrition-row-fatG')).toContainText('32.65 g');
  await expect(page.getByTestId('nutrition-row-sodiumMg')).toContainText('610 mg');
  await expect(protein).toContainText('0.75 g');
  await expect(protein).toHaveAttribute('data-nutrition-status', 'partial');
  await expect(page.getByTestId('nutrition-analysis')).toContainText('unknown 50%');

  const originalRows = await Promise.all(['energyKcal', 'proteinG', 'carbohydratesG', 'fatG', 'sodiumMg']
    .map((nutrient) => page.getByTestId(`nutrition-row-${nutrient}`).innerText()));
  await page.getByRole('button', { name: 'Mix Sauce', exact: true }).click();
  await page.getByRole('button', { name: 'Finish Mixing', exact: true }).click();
  await expect(page.locator('.mixing-controls')).toHaveAttribute('data-mixing-status', 'mixed');
  assertNutritionRowsUnchanged(page, originalRows);
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(page.locator('.mixing-controls')).toHaveAttribute('data-mixing-status', 'unmixed');
  assertNutritionRowsUnchanged(page, originalRows);
  await page.getByRole('button', { name: 'Redo', exact: true }).click();
  await expect(page.locator('.mixing-controls')).toHaveAttribute('data-mixing-status', 'mixed');
  assertNutritionRowsUnchanged(page, originalRows);

  await page.getByRole('button', { name: 'Edit Real Mayonnaise quantity', exact: true }).click();
  await page.getByLabel('Quantity for Real Mayonnaise (g)', { exact: true }).fill('60');
  await page.getByRole('button', { name: 'Apply quantity', exact: true }).click();
  await expect(page.getByTestId('mixture-total')).toHaveText('110g');
  await expect(energy).toContainText('422.78 kcal');
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(page.getByTestId('mixture-total')).toHaveText('100g');
  await expect(energy).toContainText('361.9 kcal');
  await page.getByRole('button', { name: 'Redo', exact: true }).click();
  await expect(page.getByTestId('mixture-total')).toHaveText('110g');
  await expect(energy).toContainText('422.78 kcal');

  await page.locator('[data-mixture-ingredient="progress-product:ketchup"]').getByRole('button', { name: 'Remove Regular Ketchup', exact: true }).click();
  await expect(page.getByTestId('mixture-total')).toHaveText('60g');
  await expect(energy).toContainText('365.28 kcal');
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(page.getByTestId('mixture-total')).toHaveText('110g');
  await expect(energy).toContainText('422.78 kcal');
  await page.getByRole('button', { name: 'Redo', exact: true }).click();
  await expect(page.getByTestId('mixture-total')).toHaveText('60g');

  await page.getByRole('button', { name: 'Reset Lab', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Reset Lab', exact: true }).click();
  await expect(page.getByTestId('mixture-total')).toHaveText('0g');
  await expect(page.getByTestId('nutrition-analysis')).toContainText('Add ingredients to calculate nutrition.');
  await expect(page.getByTestId('nutrition-analysis').locator('[data-testid^="nutrition-row-"]')).toHaveCount(0);
});

async function assertNutritionRowsUnchanged(page: Page, expected: string[]) {
  await expect.poll(async () => Promise.all(['energyKcal', 'proteinG', 'carbohydratesG', 'fatG', 'sodiumMg']
    .map((nutrient) => page.getByTestId(`nutrition-row-${nutrient}`).innerText()))).toEqual(expected);
}

for (const [language, direction, title] of [
  ['en', 'ltr', 'Nutrition Analysis'],
  ['ar', 'rtl', 'تحليل القيم الغذائية'],
  ['tr', 'ltr', 'Besin Değeri Analizi']
] as const) {
  test(`nutrition analysis localizes in ${language}`, async ({ page }) => {
    await page.addInitScript((locale) => localStorage.setItem('saucelab.language', locale), language);
    await useSeedCatalog(page);
    await page.goto('/lab');
    await expect(page.locator('html')).toHaveAttribute('lang', language);
    await expect(page.locator('html')).toHaveAttribute('dir', direction);
    const panel = page.getByTestId('nutrition-analysis');
    await expect(panel.locator('summary')).toHaveText(title);
    await panel.locator('summary').click();
    await expect(panel).toBeVisible();
  });
}
