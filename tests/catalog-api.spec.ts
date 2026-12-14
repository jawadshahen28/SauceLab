import { test, expect } from '@playwright/test';
import { seedProducts } from '@saucelab/shared';

test('unavailable Product API is clearly labeled as fallback and retry consumes real response data centrally', async ({ page }) => {
  let available = false;
  const data = structuredClone(seedProducts);
  data[0]!.names = { en: 'API fixture Mexicano', ar: 'مكسيكانو من اختبار الواجهة', tr: 'API test Meksika sosu' };
  data[0]!.descriptions.en = 'Synthetic API fixture description for this browser test only.';
  await page.route('**/api/products', (route) => available
    ? route.fulfill({ json: { data, meta: { count: 10, total: 10, source: 'mongodb' } } })
    : route.fulfill({ status: 503, json: { error: { code: 'DATABASE_UNAVAILABLE', message: 'Test database unavailable' } } }));
  await page.goto('/products');
  await expect(page.locator('.catalog-source-notice')).toContainText('Offline catalog preview');
  await expect(page.locator('.catalog-card')).toHaveCount(10);
  await expect(page.locator('.catalog-card h2').first()).toHaveText('Mexicano Flavor');
  available = true;
  await page.getByRole('button', { name: 'Retry catalog', exact: true }).click();
  await expect(page.locator('.catalog-source-notice')).toHaveCount(0);
  await expect(page.locator('.catalog-card h2').first()).toHaveText('API fixture Mexicano');
  await expect(page.locator('.catalog-description').first()).toHaveText('Synthetic API fixture description for this browser test only.');
  await page.locator('.catalog-card').first().getByRole('link', { name: 'View Details', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('API fixture Mexicano');
  await page.getByRole('link', { name: 'Use in Lab', exact: true }).click();
  await expect(page).toHaveURL('/lab?product=mexicano');
  await expect(page.locator('.selected-product-panel h2')).toHaveText('API fixture Mexicano');
  await page.getByRole('banner').getByRole('link', { name: 'SauceLab home', exact: true }).click();
  await expect(page.locator('#collection')).toHaveCount(0);
  await expect(page.locator('.catalog-source-notice')).toHaveCount(0);
  await page.getByRole('navigation', { name: 'Footer navigation' }).getByRole('link', { name: 'About Progress' }).click();
  await expect(page.locator('.about-bottle-grid span').first()).toHaveText('API fixture Mexicano');
  await page.getByRole('banner').getByRole('button', { name: 'Arabic', exact: true }).click();
  await expect(page.locator('.about-bottle-grid span').first()).toHaveText('مكسيكانو من اختبار الواجهة');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.locator('.catalog-source-notice')).toHaveCount(0);
  await page.getByRole('banner').getByRole('button', { name: 'التركية', exact: true }).click();
  await expect(page.locator('.about-bottle-grid span').first()).toHaveText('API test Meksika sosu');
  await expect(page.locator('.catalog-source-notice')).toHaveCount(0);
});

test('catalog loading, malformed responses and empty database results are honest', async ({ page }) => {
  let release: (() => void) | undefined;
  const pending = new Promise<void>((resolve) => { release = resolve; });
  await page.route('**/api/products', async (route) => { await pending; await route.fulfill({ json: { data: [{ invalid: true }], meta: { source: 'mongodb', count: 1, total: 1 } } }); });
  await page.goto('/products');
  await expect(page.locator('.catalog-source-notice')).toContainText('Loading product database');
  await expect(page.getByRole('button', { name: 'Retry catalog', exact: true })).toBeDisabled();
  release!();
  await expect(page.locator('.catalog-source-notice')).toContainText('Offline catalog preview');
  await page.unroute('**/api/products');
  await page.route('**/api/products', (route) => route.fulfill({ json: { data: [], meta: { count: 0, total: 0, source: 'mongodb' } } }));
  await page.getByRole('button', { name: 'Retry catalog', exact: true }).click();
  await expect(page.locator('.catalog-source-notice')).toContainText('has no active products');
  await expect(page.locator('.catalog-card')).toHaveCount(0);
  await expect(page.locator('.catalog-source-notice')).not.toContainText('Offline');
});

test('provided product metadata is rendered rather than replaced by unavailable text', async ({ page }) => {
  const data = structuredClone(seedProducts);
  data[0]!.price = { amount: 2, currency: 'USD', basis: 'per-package', source: 'Synthetic test fixture only', verifiedAt: null };
  await page.route('**/api/products', (route) => route.fulfill({ json: { data, meta: { source: 'mongodb', count: 10, total: 10 } } }));
  await page.goto('/products/mexicano');
  await expect(page.locator('.source-database')).toHaveCount(0);
  await expect(page.locator('.product-information')).toContainText('Synthetic test fixture only');
  await expect(page.getByText('Pricing information has not been provided.', { exact: true })).toHaveCount(0);
  await expect(page.getByText('Allergen information has not been verified.', { exact: true })).toBeVisible();
});

test('real default service keeps liveness while MongoDB-dependent endpoints report unavailable', async ({ request }) => {
  // This browser suite uses the credential-free development service, not a test database.
  const health = await request.get('/api/health');
  expect(await health.json()).toEqual({ status: 'ok', service: 'SauceLab API' });
  const ready = await request.get('/api/ready');
  const readiness = await ready.json();
  if (readiness.database.status !== 'connected') {
    expect(ready.status()).toBe(503);
    const products = await request.get('/api/products');
    expect(products.status()).toBe(503);
    expect((await products.json()).error.code).toBe('DATABASE_UNAVAILABLE');
  } else {
    expect(ready.status()).toBe(200);
  }
});
