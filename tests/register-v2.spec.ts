import { mkdirSync, readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import { seedProducts } from '@saucelab/shared';

const evidence = 'docs/screenshots/v2-012';
mkdirSync(evidence, { recursive: true });

for (const language of ['en', 'ar', 'tr']) {
  for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    test(`registration form and responsive design in ${language} at ${viewport.width}px`, async ({ page }) => {
      const copy = JSON.parse(readFileSync(`client/src/locales/${language}/translation.json`, 'utf8')).auth;
      await page.setViewportSize(viewport);
      await page.addInitScript(value => localStorage.setItem('saucelab.language', value), language);
      await page.route('**/api/auth/me', route => route.fulfill({ status: 401, json: { error: { code: 'UNAUTHENTICATED' } } }));
      await page.route('**/api/products', route => route.fulfill({ json: { data: seedProducts, meta: { count: 10, total: 10, source: 'mongodb' } } }));
      await page.goto('/register?returnTo=%2Fmy-lab');
      await expect(page.locator('html')).toHaveAttribute('dir', language === 'ar' ? 'rtl' : 'ltr');
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(copy.registerTitle);
      await expect(page.locator('.sl-register-v2 .sl-login-v2__bottles img')).toHaveCount(3);
      await expect(page.locator('.sl-register-v2 .sl-login-v2__card .progress-logo')).toHaveAttribute('src', '/assets/logos/progress-logo.png');
      await expect(page.locator('input[name="accountType"]:checked')).toHaveValue('personal');
      for (const name of ['name', 'email', 'password', 'confirmPassword']) await expect(page.locator(`input[name="${name}"]`)).toBeVisible();
      await expect(page.locator('input[name="businessName"]')).toHaveCount(0);
      await expect(page.getByRole('link', { name: copy.signIn, exact: true }).last()).toHaveAttribute('href', '/login?returnTo=%2Fmy-lab');
      await page.screenshot({ path: `${evidence}/register-personal-${language}-${viewport.width}.png`, fullPage: true });
      await page.locator('input[value="restaurant"]').check();
      for (const name of ['businessName', 'businessType', 'country', 'city']) await expect(page.locator(`input[name="${name}"]`)).toBeVisible();
      await page.screenshot({ path: `${evidence}/register-restaurant-${language}-${viewport.width}.png`, fullPage: true });
      const password = page.locator('input[name="password"]');
      await page.locator('.password-input button').first().click();
      await expect(password).toHaveAttribute('type', 'text');
      await page.locator('.password-input button').first().click();
      await expect(password).toHaveAttribute('type', 'password');
      await page.locator('form .auth-submit').click();
      await expect(page.locator('.field-error').first()).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    });
  }
}
