import { test, expect } from '@playwright/test';
import { seedProducts, type AssistantRequest } from '@saucelab/shared';
import { fixtureProposal } from './fixtures/assistant.js';

test('startup proxy failures recover status, identity and catalog without sending a message', async ({ page }) => {
  let recovered = false, statusReads = 0, sessionReads = 0, catalogReads = 0;
  const messages: AssistantRequest[] = [];
  await page.route('**/api/**', route => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/api/ai/chat') {
      messages.push(route.request().postDataJSON() as AssistantRequest);
      return route.fulfill({ json: { data: { message: 'Isolated recovery fixture.', proposals: [fixtureProposal] } } });
    }
    if (path === '/api/ai/status') statusReads++;
    if (path === '/api/auth/me') sessionReads++;
    if (path === '/api/products') catalogReads++;
    if (!recovered) return route.fulfill({ status: 502, json: { error: { code: 'ISOLATED_PROXY_FAILURE' } } });
    if (path === '/api/ai/status') return route.fulfill({ json: { data: { configured: true, provider: 'isolated-fixture' } } });
    if (path === '/api/auth/me') return route.fulfill({ status: 401, json: { error: { code: 'UNAUTHENTICATED' } } });
    if (path === '/api/products') return route.fulfill({ json: { data: seedProducts, meta: { count: 10, total: 10, source: 'mongodb' } } });
    return route.fulfill({ status: 503, json: { error: { code: 'ISOLATED_ONLY' } } });
  });
  await page.goto('/lab?assistant=chat');
  await expect(page.locator('.assistant-header-status')).toContainText('Temporarily unavailable');
  await expect(page.locator('#assistant-message')).toBeEnabled();
  await expect(page.locator('.assistant-first-use')).toHaveCount(0);
  await page.locator('#assistant-message').fill('Intentional message after recovery');
  const failedSessionReads = sessionReads, failedCatalogReads = catalogReads;
  recovered = true;
  await expect(page.locator('.assistant-header-status')).toContainText('Ready', { timeout: 15000 });
  await expect.poll(() => sessionReads).toBeGreaterThan(failedSessionReads);
  await expect.poll(() => catalogReads).toBeGreaterThan(failedCatalogReads);
  await expect(page.locator('.catalog-source-notice')).toHaveCount(0);
  expect(messages).toHaveLength(0);
  expect(await page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('saucelab.ai-consent.')))).toHaveLength(0);
  await page.locator('.assistant-send').click();
  await expect(page.getByTestId('recipe-proposal')).toBeVisible();
  expect(messages).toHaveLength(1);
  expect(messages[0]!.externalProcessingConsent).toBe(true);
  expect(messages[0]!.sharePurchaseData).toBe(false);
  expect(messages[0]!.prices).toEqual([]);
  expect(statusReads).toBeLessThanOrEqual(5);
});

for (const status of [401, 403, 429]) test(`status HTTP ${status} never causes automatic authorization or message retry`, async ({ page }) => {
  let reads = 0, messages = 0;
  await page.route('**/api/**', route => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/api/ai/status') { reads++; return route.fulfill({ status, json: { error: { code: 'ISOLATED_REJECTION' } } }); }
    if (path === '/api/ai/chat') messages++;
    if (path === '/api/auth/me') return route.fulfill({ status: 401, json: { error: { code: 'UNAUTHENTICATED' } } });
    if (path === '/api/products') return route.fulfill({ json: { data: seedProducts, meta: { count: 10, total: 10, source: 'mongodb' } } });
    return route.fulfill({ status: 503, json: { error: { code: 'ISOLATED_ONLY' } } });
  });
  await page.goto('/lab?assistant=chat');
  await expect(page.locator('.assistant-header-status')).toContainText('Temporarily unavailable');
  const settledReads = reads;
  await page.waitForTimeout(1500);
  expect(reads).toBe(settledReads);
  expect(messages).toBe(0);
  await expect(page.locator('#assistant-message')).toBeEnabled();
});
