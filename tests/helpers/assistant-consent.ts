import type { Page } from '@playwright/test';
import { seedProducts } from '@saucelab/shared';
export async function installAssistantReadFixtures(page: Page) {
  await page.route('**/api/auth/me', route => route.fulfill({ status: 401, json: { error: { code: 'UNAUTHENTICATED' } } }));
  await page.route('**/api/products', route => route.fulfill({ json: { data: seedProducts, meta: { count: 10, total: 10, source: 'mongodb' } } }));
}
/** Legacy helper: opening is now nonblocking; only actual submission grants consent. */
export async function grantAssistantConsent(page: Page, language = 'en') {
  await page.locator(`html[lang="${language}"]`).waitFor();
  await page.locator('.assistant-welcome,.assistant-smart-optimize,.assistant-composer:not([hidden])').first().waitFor({ state: 'visible' });
}
