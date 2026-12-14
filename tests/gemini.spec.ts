import {grantAssistantConsent,installAssistantReadFixtures} from './helpers/assistant-consent.js';
import {enterQuote} from './helpers/quotes.js';
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import type { AssistantRequest } from '@saucelab/shared';
import { fixtureProposal } from './fixtures/assistant.js';

test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
test('external processing is explicit, purchase context defaults private and revocation clears resend history', async ({ page }) => {
  const requests: AssistantRequest[] = [];
  await page.route('**/api/ai/status', route => route.fulfill({ json: { data: { configured: true, provider: 'isolated-fixture' } } }));
  await page.route('**/api/ai/chat', route => { requests.push(route.request().postDataJSON() as AssistantRequest); return route.fulfill({ json: { data: { message: 'Isolated fixture only.', proposals: [fixtureProposal] } } }); });
  await page.goto('/lab?product=barbecue'); await expect(page.getByLabel('Quantity (g)', { exact: true })).toBeEnabled();
  await page.getByLabel('Quantity (g)', { exact: true }).fill('7'); await page.getByRole('button', { name: 'Add to Bowl', exact: true }).click(); await expect(page.getByRole('button', { name: 'Add to Bowl', exact: true })).toBeEnabled();
  await page.locator('.lab-action-cost').click(); await enterQuote(page,'progress-product:barbecue','3.80'); await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Chat with SauceLab AI', exact: true }).click();
  await expect(page.locator('.assistant-inline-disclosure')).toContainText('Google Gemini'); await expect(page.locator('.assistant-inline-disclosure')).toContainText('free-tier content');
  await expect(page.getByLabel('Your message', { exact: true })).toBeVisible(); const send = page.locator('.assistant-send'); await expect(send).toBeDisabled(); expect(requests).toHaveLength(0);
  await page.getByRole('button',{name:'Planning & optimization',exact:true}).click(); await page.getByText('Restaurant planning context', { exact: true }).click(); await page.getByLabel('Target recipe budget', { exact: true }).fill('20');
  const purchase = page.getByLabel('Share purchase prices and target budget with Gemini.', { exact: true }); await expect(purchase).not.toBeChecked();
  await page.getByRole('button',{name:'Close planning controls',exact:true}).click(); await grantAssistantConsent(page); await page.getByLabel('Your message',{exact:true}).fill('Isolated fixture request'); await send.click(); await expect(page.getByTestId('recipe-proposal')).toBeVisible();
  expect(requests).toHaveLength(1); expect(requests[0]!.externalProcessingConsent).toBe(true); expect(requests[0]!.prices).toEqual([]); expect(requests[0]!.restaurant.budget).toBeNull();
  await page.getByRole('button',{name:'Planning & optimization',exact:true}).click(); await purchase.check(); await page.getByRole('button',{name:'Close planning controls',exact:true}).click(); await expect(page.getByRole('log').locator('article')).toHaveCount(0);
  await page.getByLabel('Your message', { exact: true }).fill('Shared-price isolated fixture'); await send.click(); await expect(page.getByTestId('recipe-proposal')).toBeVisible();
  expect(requests[1]!.prices[0]!.packagePrice).toBe('3.80'); expect(requests[1]!.restaurant.budget).toEqual({ amount: '20', currency: 'TRY' }); expect(requests[1]!.history).toEqual([]);
  await page.getByRole('button',{name:'Planning & optimization',exact:true}).click(); await purchase.uncheck(); await page.getByRole('button',{name:'Close planning controls',exact:true}).click(); await expect(page.getByRole('log').locator('article')).toHaveCount(0); await page.getByLabel('Your message', { exact: true }).fill('Private again'); await send.click(); await expect(page.getByTestId('recipe-proposal')).toBeVisible();
  expect(requests[2]!.history).toEqual([]); expect(requests[2]!.prices).toEqual([]); expect(requests[2]!.restaurant.budget).toBeNull();
  await page.locator('.assistant-privacy > summary').click(); await page.getByRole('button',{name:'Withdraw AI consent',exact:true}).click(); await expect(send).toBeDisabled(); await expect(page.getByRole('log').locator('article')).toHaveCount(0);
  await page.keyboard.press('Escape'); await expect(page.getByTestId('mixture-total')).toHaveText('7g');
});

test('empty Lab also requires confirmation; localized provider failures never block manual editing', async ({ page }) => {
  test.setTimeout(60000);
  await page.route('**/api/ai/status', route => route.fulfill({ json: { data: { configured: true, provider: 'isolated-fixture' } } }));
  await page.route('**/api/ai/chat', route => route.fulfill({ json: { data: { message: 'Isolated fixture only.', proposals: [fixtureProposal] } } }));
  await page.goto('/lab?assistant=chat'); await grantAssistantConsent(page); await page.getByLabel('Your message', { exact: true }).fill('Isolated fixture'); await page.locator('.assistant-send').click();
  await page.getByRole('button', { name: 'Apply Recipe to Lab', exact: true }).click(); await expect(page.getByRole('dialog', { name: 'Apply this recipe?', exact: true })).toBeVisible(); await expect(page.getByTestId('mixture-total')).toHaveText('0g');
  await page.getByRole('dialog', { name: 'Apply this recipe?', exact: true }).getByRole('button', { name: 'Cancel', exact: true }).click(); await page.keyboard.press('Escape');
  for (const language of ['en', 'ar', 'tr'] as const) {
    const copy = JSON.parse(readFileSync(`client/src/locales/${language}/translation.json`, 'utf8'));
    await page.locator(`.site-header button[lang="${language}"]`).click(); await page.getByRole('button', { name: copy.assistant.chat, exact: true }).click();
    for (const [code, key] of [['AI_INVALID_KEY','invalidKey'],['AI_MODEL_UNSUPPORTED','unsupportedModel'],['AI_QUOTA_EXCEEDED','quota'],['AI_TIMEOUT','timeout'],['AI_CONTEXT_UNAVAILABLE','contextUnavailable'],['AI_UNAVAILABLE','unavailable'],['AI_INVALID_RESPONSE','invalidResponse']] as const) {
      await page.route('**/api/ai/chat', route => route.fulfill({ status: code === 'AI_QUOTA_EXCEEDED' ? 429 : 503, json: { error: { code, message: 'Safe isolated failure fixture' } } }));
      await page.getByRole('button', { name: copy.assistant.newChat, exact: true }).click(); await page.getByLabel(copy.assistant.messageLabel, { exact: true }).fill('Isolated failure fixture'); await page.getByRole('button', { name: copy.assistant.send, exact: true }).click(); await expect(page.locator('.assistant-error p')).toHaveText(copy.assistant.errors[key]);
    }
    await page.keyboard.press('Escape');
  }
  await page.locator('.site-header button[lang="en"]').click(); await page.getByRole('button', { name: 'Select Original Barbecue Sauce', exact: true }).click(); await page.getByLabel('Quantity (g)', { exact: true }).fill('5'); await page.getByRole('button', { name: 'Add to Bowl', exact: true }).click(); await expect(page.getByTestId('mixture-total')).toHaveText('5g');
});

test.beforeEach(async({page})=>{await installAssistantReadFixtures(page);});
