import { test, expect } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { fixtureMyLab } from './fixtures/my-lab-final.js';

const shots = 'docs/screenshots/my-lab-v2';
mkdirSync(shots, { recursive: true });

for (const [language, width, height, file] of [
  ['en', 1440, 900, 'english-desktop.png'],
  ['ar', 1440, 900, 'arabic-desktop.png'],
  ['en', 390, 844, 'english-mobile.png'],
  ['ar', 390, 844, 'arabic-mobile.png'],
] as const) {
  test(`My Lab V2 ${language} ${width}px renders isolated saved recipes without overflow`, async ({ page }) => {
    await fixtureMyLab(page, language);
    await page.setViewportSize({ width, height });
    await page.goto('/my-lab');
    await expect(page.locator('.mlv2-recipe')).toHaveCount(6);
    await expect(page.locator('.mlv2-products img')).toHaveCount(3);
    await expect(page.locator('.mlv2-restaurant')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    expect(await page.locator('.mlv2-layout').evaluate(el => getComputedStyle(el).direction)).toBe('ltr');
    await page.screenshot({ path: `${shots}/${file}`, fullPage: true });
  });
}

test('My Lab V2 keeps filtering, favorites, editing, duplication, comparison and batch controls', async ({ page }) => {
  const fixture = await fixtureMyLab(page);
  await page.goto('/my-lab');
  await expect(page.locator('.mlv2-recipe')).toHaveCount(6);
  await page.getByRole('button', { name: 'Filters' }).click();
  await page.locator('.mlv2-filters').getByRole('button', { name: 'Favorites' }).click();
  await expect(page.locator('.mlv2-recipe')).toHaveCount(1);
  await page.locator('.mlv2-side-nav').getByRole('button', { name: 'Saved Recipes' }).click();
  await page.getByRole('textbox', { name: 'Search recipes' }).fill('Red fixture');
  await expect(page.locator('.mlv2-recipe')).toHaveCount(1);
  await page.getByRole('textbox', { name: 'Search recipes' }).clear();
  await page.getByRole('combobox', { name: 'Sort recipes' }).selectOption('name');
  await expect(page.locator('.mlv2-recipe').first().locator('h3')).toHaveText('Creamy fixture');
  await page.getByRole('button', { name: 'List', exact: true }).click();
  await expect(page.locator('.mlv2-recipes')).toHaveClass(/list/);
  const first = page.locator('.mlv2-recipe').first();
  await first.getByRole('button', { name: 'Favorites' }).click();
  await expect.poll(() => fixture.requests.some(r => r.startsWith('PATCH /api/recipes/'))).toBe(true);
  await first.getByRole('button', { name: 'Edit recipe' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click();
  if (!await first.locator('.mlv2-menu').evaluate(el => el.hasAttribute('open'))) await first.locator('.mlv2-menu summary').click();
  await first.getByRole('button', { name: 'Duplicate' }).click();
  await expect(page.locator('.mlv2-recipe')).toHaveCount(7);
  if (!await first.locator('.mlv2-menu').evaluate(el => el.hasAttribute('open'))) await first.locator('.mlv2-menu summary').click();
  await first.getByRole('button', { name: 'Compare' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click();
  if (!await first.locator('.mlv2-menu').evaluate(el => el.hasAttribute('open'))) await first.locator('.mlv2-menu summary').click();
  await first.getByRole('button', { name: 'Delete recipe' }).click();
  await expect(page.getByRole('dialog').getByText('Permanently delete this private recipe?')).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click();
  await page.locator('.mlv2-restaurant').getByRole('button', { name: 'Create Batch Sheet' }).click();
  await expect(page.getByRole('dialog').getByLabel('Target batch weight (kg)')).toBeVisible();
});

test('personal account sees private recipes without restaurant production controls', async ({ page }) => {
  await fixtureMyLab(page);
  await page.route('**/api/auth/me', route => route.fulfill({ json: { data: { user: { id: 'isolated-personal-owner', name: 'Personal Fixture', email: 'personal@example.invalid', accountType: 'personal', preferredLanguage: 'en', restaurant: null, emailVerified: true, emailVerifiedAt: '2026-12-12T10:00:00.000Z' }, csrfToken: 'a'.repeat(43) } } }));
  await page.goto('/my-lab');
  await expect(page.locator('.mlv2-recipe')).toHaveCount(6);
  await expect(page.locator('.mlv2-profile')).toContainText('Personal Account');
  await expect(page.locator('.mlv2-restaurant')).toHaveCount(0);
});

test('guest My Lab stays public while saved recipe access remains gated', async ({ page }) => {
  await page.goto('/my-lab');
  await expect(page).toHaveURL('/my-lab');
  await expect(page.getByText('Sign in to save private recipes. Your current Lab draft stays on this device.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Sign In' }).last()).toHaveAttribute('href', '/login?returnTo=/my-lab');
  await expect(page.locator('.mlv2-recipe')).toHaveCount(0);
});
