import {grantAssistantConsent,installAssistantReadFixtures} from './helpers/assistant-consent.js';
import {enterQuote} from './helpers/quotes.js';
import { test, expect, type Page } from '@playwright/test';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { fixtureProposal } from './fixtures/assistant.js';
import { analyzeMixture, type AssistantRequest } from '@saucelab/shared';

const evidence = 'test-results/assistant-010'; mkdirSync(evidence, { recursive: true });
test.use({ viewport: { width: 1440, height: 810 }, reducedMotion: 'no-preference', video: 'on' });
// Routine browser checks never consume the real key or free provider quota.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/ai/status', route => route.fulfill({ json: { data: { configured: false, provider: null } } }));
  await page.route('**/api/ai/chat', route => route.fulfill({ status: 503, json: { error: { code: 'AI_NOT_CONFIGURED', message: 'Isolated unavailable-provider fixture' } } }));
});
const total = (page: Page) => page.getByTestId('mixture-total');
async function add(page: Page, name: string, grams: string, expected: string) {
  await page.getByRole('button', { name: `Select ${name}`, exact: true }).click(); await expect(page.locator('.selected-bottle-stage h2')).toHaveText(name);
  await page.getByLabel('Quantity (g)', { exact: true }).fill(grams); await expect(page.getByLabel('Quantity (g)', { exact: true })).toHaveValue(grams);
  await page.getByRole('button', { name: 'Add to Bowl', exact: true }).click(); await expect(page.getByRole('button', { name: 'Add to Bowl', exact: true })).toBeEnabled(); await expect(total(page)).toHaveText(`${expected}g`);
}
async function open(page: Page) { await page.getByRole('button', { name: 'Chat with SauceLab AI', exact: true }).click(); await expect(page.locator('.assistant-drawer')).toBeVisible(); }
async function send(page: Page, message = 'Isolated fixture request') { if(await page.locator('.assistant-tools-panel').isVisible())await page.getByRole('button',{name:'Close planning controls',exact:true}).click(); await grantAssistantConsent(page); await page.getByLabel('Your message', { exact: true }).fill(message); await page.getByRole('button', { name: 'Send', exact: true }).click(); }
async function fixture(page: Page) {
  await page.route('**/api/ai/status', route => route.fulfill({ json: { data: { configured: true, provider: 'isolated-test' } } }));
  await page.route('**/api/ai/chat', route => route.fulfill({ json: { data: { message: 'Isolated test fixture, not an AI recommendation.', proposals: [fixtureProposal] } } }));
}
async function propose(page: Page) { await open(page); await send(page); await expect(page.getByTestId('recipe-proposal')).toBeVisible(); }
async function accept(page: Page, replace = false) { await page.getByRole('button', { name: 'Apply Recipe to Lab', exact: true }).click(); await page.getByRole('button', { name: replace ? 'Replace and pour' : 'Pour recipe', exact: true }).click(); await expect(page.locator('.assistant-drawer')).not.toBeVisible(); }
const draftBytes = (page: Page) => page.evaluate(() => localStorage.getItem('saucelab.lab.v1.guest'));
const photoBox = (page: Page) => page.locator('.mixing-bowl').evaluate(e => { const b = e.getBoundingClientRect(); return { x: b.x, y: b.y, width: b.width, height: b.height }; });

test('manual Lab stays independent; mocked unavailable drawer preserves geometry, draft, history and focus', async ({ page }) => {
  test.setTimeout(60_000); await page.emulateMedia({ reducedMotion: 'reduce' }); let posts = 0; page.on('request', request => { if (request.method() === 'POST' && request.url().includes('/api/ai/')) posts++; });
  await page.goto('/lab'); await add(page, 'Real Mayonnaise', '50', '50'); await add(page, 'Regular Ketchup', '50', '100');
  await page.getByRole('button', { name: 'Mix Sauce', exact: true }).click(); await expect(page.locator('[data-mixing-status]')).toHaveAttribute('data-mixing-status', 'mixed'); expect(posts).toBe(0);
  const trigger = page.getByRole('button', { name: 'Chat with SauceLab AI', exact: true }); await trigger.scrollIntoViewIfNeeded(); const before = await photoBox(page), bytes = await draftBytes(page);
  await open(page); await expect(page.locator('.assistant-header-status')).toContainText('not configured'); expect(await photoBox(page)).toEqual(before);
  await send(page, 'Please improve my sauce without changing my ingredients yet.'); await expect(page.locator('.assistant-error')).toContainText('not configured'); expect(posts).toBe(1);
  await page.getByRole('button', { name: 'Retry', exact: true }).click(); await expect.poll(() => posts).toBe(2); await expect(page.locator('.assistant-error')).toContainText('not configured');
  await page.keyboard.press('Escape'); await expect(trigger).toBeFocused(); expect(await draftBytes(page)).toBe(bytes); await open(page); await expect(page.getByRole('log')).toContainText('Please improve my sauce');
  await page.getByRole('button', { name: 'New Chat', exact: true }).click(); await expect(page.getByRole('log').locator('article')).toHaveCount(0); expect(await draftBytes(page)).toBe(bytes);
  await page.getByRole('button', { name: 'Close SauceLab AI', exact: true }).click(); await page.goto('/recipes'); await expect(page).toHaveURL('/lab?assistant=chat'); await expect(page.locator('.assistant-drawer')).toBeVisible(); await expect(total(page)).toHaveText('100g');
  await page.keyboard.press('Escape'); const nav = page.getByRole('navigation', { name: 'Main navigation', exact: true }); await expect(nav.getByRole('link')).toHaveCount(5); await expect(nav.getByRole('link', { name: 'AI Recipes', exact: true })).toHaveCount(0);
  await page.goto('/'); await page.locator('.feature-card[href="/lab?assistant=chat"]').click(); await expect(page.locator('.assistant-drawer')).toBeVisible(); await expect(total(page)).toHaveText('100g');
});

test('test proposal previews real analyses, confirms replacement, pours exactly once and groups undo/redo', async ({ page }) => {
  test.setTimeout(90_000); await fixture(page); const errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
  let sent: AssistantRequest | null = null; await page.route('**/api/ai/chat', route => { sent = route.request().postDataJSON() as AssistantRequest; return route.fulfill({ json: { data: { message: 'Isolated fixture only.', proposals: [fixtureProposal] } } }); });
  await page.goto('/lab'); await add(page, 'Original Barbecue Sauce', '7', '7'); const original = await draftBytes(page);
  await page.locator('.lab-action-cost').click(); await enterQuote(page,'progress-product:barbecue','3.80'); await page.keyboard.press('Escape');
  await open(page); await page.getByRole('button',{name:'Planning & optimization',exact:true}).click(); await page.getByText('Restaurant planning context', { exact: true }).click(); await page.getByLabel('Share purchase prices and target budget with Gemini.', { exact: true }).check(); await page.getByLabel('Target recipe budget', { exact: true }).fill('20'); await page.locator('.assistant-planning').filter({has:page.getByText('Restaurant planning context',{exact:true})}).getByLabel('Currency (ISO)',{exact:true}).selectOption('EUR'); await page.getByLabel('Target serving weight (g)', { exact: true }).fill('30'); await page.getByLabel('Target batch weight (g)', { exact: true }).fill('5000'); await page.getByLabel('Desired number of servings', { exact: true }).fill('100'); await send(page);
  await expect(page.getByTestId('recipe-proposal')).toBeVisible(); expect(sent).not.toBeNull(); const request = sent as unknown as AssistantRequest; expect(request.restaurant).toEqual({ budget: { amount: '20', currency: 'EUR' }, servingGrams: 30, targetBatchGrams: 5000, servings: 100 }); expect(request.accountMode).toBe('guest'); expect(request.entries[0]!.grams).toBe(7); expect(request.prices[0]!.packagePrice).toBe('3.80'); for (const key of ['email', 'password', 'user', 'csrfToken']) expect(Object.keys(request)).not.toContain(key);
  await page.getByRole('button', { name: 'Preview Recipe', exact: true }).click(); await expect(page.getByTestId('recipe-proposal')).toContainText('100 g'); await expect(page.getByTestId('recipe-proposal')).toContainText('AI-generated'); await expect(page.getByTestId('recipe-proposal')).toContainText('No verified declaration available'); await expect(page.getByTestId('recipe-proposal')).toContainText('USD 0.25'); expect(await draftBytes(page)).toBe(original);
  await page.getByRole('button', { name: 'Compare with Current Recipe', exact: true }).click(); await expect(page.getByRole('table', {name:'Current recipe and proposal'})).toContainText('Current'); await page.screenshot({ path: `${evidence}/comparison-fixture.png` });
  await page.getByRole('button', { name: 'Apply Recipe to Lab', exact: true }).click(); await expect(page.getByRole('dialog', { name: 'Replace the current mixture?' })).toBeVisible(); await page.getByRole('dialog', { name: 'Replace the current mixture?' }).getByRole('button', { name: 'Cancel', exact: true }).click(); expect(await draftBytes(page)).toBe(original);
  await page.getByRole('button', { name: 'Apply Recipe to Lab', exact: true }).click(); await page.getByRole('button', { name: 'Replace and pour', exact: true }).evaluate((button: HTMLButtonElement) => { button.click(); button.click(); });
  await expect(page.locator('.mixing-bowl')).toBeInViewport({ ratio: .5 });
  await page.evaluate(() => { const frames: { phase: string | null; total: string | null; name: string | null; stream: boolean }[] = []; Object.assign(window, { assistantFrames: frames }); const end = performance.now() + 18000; function frame() { frames.push({ phase: document.querySelector('[data-pour-phase]')?.getAttribute('data-pour-phase') ?? null, total: document.querySelector('[data-testid=mixture-total]')?.textContent ?? null, name: document.querySelector('.selected-ingredient-copy h2')?.textContent ?? null, stream: Boolean(document.querySelector('[data-layer=pouring-stream]')) }); if (performance.now() < end) requestAnimationFrame(frame); } requestAnimationFrame(frame); });
  await expect(page.locator('[data-layer=pouring-stream]')).toBeVisible(); await page.screenshot({ path: `${evidence}/queued-active-pour.png` }); await expect(page.locator('.recipe-application-toast')).toContainText('Recipe applied', { timeout: 25000 });
  await expect(total(page)).toHaveText('100g'); await expect(page.locator('.mixture-row')).toHaveCount(4); const result = JSON.parse((await draftBytes(page))!); expect(result.present.entries).toEqual(fixtureProposal.entries); expect(result.past.length).toBe(JSON.parse(original!).past.length + 1);
  const frames = await page.evaluate(() => (window as unknown as { assistantFrames: { phase: string; total: string; name: string; stream: boolean }[] }).assistantFrames); expect(frames.map(f => f.total)).toEqual(expect.arrayContaining(['25g', '75g', '95g', '100g'])); expect(frames.map(f => f.phase)).toEqual(expect.arrayContaining(['moving', 'tilting', 'pouring', 'returning'])); for (const name of ['Original Barbecue Sauce', 'Real Mayonnaise', 'Yellow Mustard', 'Paprika']) expect(frames.some(f => f.name === name && f.stream)).toBe(true);
  writeFileSync(`${evidence}/application-frames.json`, JSON.stringify(frames));
  expect(JSON.parse((await page.getByTestId('flavor-analysis').getAttribute('data-analysis-signature'))!).scores).toEqual(['sweetness','heat','sourness','saltiness','smokiness','creaminess'].map(key => analyzeMixture({ entries: fixtureProposal.entries }).sensory[key as 'sweetness'].score));
  await page.getByRole('button', { name: 'Undo', exact: true }).click(); await expect(total(page)).toHaveText('7g'); await page.getByRole('button', { name: 'Redo', exact: true }).click(); await expect(total(page)).toHaveText('100g'); await page.reload(); await expect(total(page)).toHaveText('100g'); expect(errors).toEqual([]);
});

test('cancelling the queue retains only accepted pours, with one undo checkpoint and no resumed queue', async ({ page }) => {
  test.setTimeout(60_000); await fixture(page); await page.goto('/lab'); await add(page, 'Original Barbecue Sauce', '7', '7'); await propose(page); await accept(page, true);
  await expect(total(page)).toHaveText('25g'); await page.getByRole('button', { name: 'Cancel remaining pours', exact: true }).click(); await expect(page.locator('.recipe-application-toast')).toContainText('Queue cancelled', { timeout: 10000 }); await page.waitForTimeout(2400); await expect(total(page)).toHaveText('25g'); await expect(page.locator('.mixture-row')).toHaveCount(1);
  await page.screenshot({ path: `${evidence}/queue-cancelled.png` }); await page.getByRole('button', { name: 'Undo', exact: true }).click(); await expect(total(page)).toHaveText('7g'); await page.getByRole('button', { name: 'Redo', exact: true }).click(); await expect(total(page)).toHaveText('25g'); await page.reload(); await page.waitForTimeout(500); await expect(total(page)).toHaveText('25g'); await expect(page.locator('.recipe-application-toast')).toHaveCount(0);
});

test('navigation and refresh stop queued application without losing accepted grams or manual usability', async ({ page }) => {
  test.setTimeout(65000); await fixture(page); await page.goto('/lab'); await propose(page); await accept(page);
  await page.evaluate(() => { document.addEventListener('click', event => { if ((event.target as Element).closest('a[href="/products"]')) { const saved=JSON.parse(localStorage.getItem('saucelab.lab.v1.guest')!); sessionStorage.setItem('navigation-grams',String(saved.present.entries.reduce((n:number,e:{grams:number})=>n+e.grams,0))); } },true); });
  await page.getByRole('navigation', { name:'Main navigation',exact:true }).getByRole('link',{name:'Products',exact:true}).click();
  const accepted=Number(await page.evaluate(()=>sessionStorage.getItem('navigation-grams')));expect(accepted).toBeGreaterThan(0);expect(accepted).toBeLessThan(100);
  await page.waitForTimeout(2400);await page.goto('/lab');await expect(total(page)).toHaveText(accepted+'g');await expect(page.locator('.recipe-application-toast')).toHaveCount(0);
  await add(page,'Original Barbecue Sauce','5',String(accepted+5));await page.getByRole('button',{name:'Undo',exact:true}).click();await expect(total(page)).toHaveText(accepted+'g');await page.getByRole('button',{name:'Undo',exact:true}).click();await expect(total(page)).toHaveText('0g');
  await propose(page);await accept(page);await page.evaluate(()=>{window.addEventListener('beforeunload',()=>{const saved=JSON.parse(localStorage.getItem('saucelab.lab.v1.guest')!);sessionStorage.setItem('refresh-grams',String(saved.present.entries.reduce((n:number,e:{grams:number})=>n+e.grams,0)));},{once:true});});await page.reload();
  const refreshed=Number(await page.evaluate(()=>sessionStorage.getItem('refresh-grams')));expect(refreshed).toBeGreaterThan(0);expect(refreshed).toBeLessThan(100);await page.waitForTimeout(2500);await expect(total(page)).toHaveText(refreshed+'g');await add(page,'Original Barbecue Sauce','5',String(refreshed+5));
});

test('invalid provider proposals never render actionable cards or replace the existing mixture', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); await fixture(page); await page.goto('/lab'); await add(page, 'Original Barbecue Sauce', '7', '7'); const original = await draftBytes(page);
  for (const proposal of [{ ...fixtureProposal, entries: [{ ingredientId: 'unavailable-product', sourceType: 'progress-product', grams: 100 }] }, { ...fixtureProposal, totalGrams: 999 }, { ...fixtureProposal, nutrition: { calories: 0 } }]) {
    await page.route('**/api/ai/chat', route => route.fulfill({ json: { data: { message: 'Invalid test fixture.', proposals: [proposal] } } }));
    if (!await page.locator('.assistant-drawer').isVisible()) await open(page); await page.getByRole('button', { name: 'New Chat', exact: true }).click(); await send(page); await expect(page.locator('.assistant-error')).toContainText('rejected'); await expect(page.getByTestId('recipe-proposal')).toHaveCount(0); expect(await draftBytes(page)).toBe(original);
  }
});

test('new chat aborts pending work and ignores a late isolated reply', async ({ page }) => {
  await fixture(page); let release: (() => void) | undefined; const pending = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/api/ai/chat', async route => { await pending; await route.fulfill({ json: { data: { message: 'Late isolated fixture.', proposals: [fixtureProposal] } } }).catch(() => undefined); });
  await page.goto('/lab'); await open(page); await send(page); await expect(page.locator('.assistant-loading')).toBeVisible(); await page.getByRole('button', { name: 'New Chat', exact: true }).click(); release!(); await page.waitForTimeout(300); await expect(page.getByRole('log').locator('article')).toHaveCount(0); await expect(page.locator('.assistant-loading')).toHaveCount(0); await expect(total(page)).toHaveText('0g');
});

for (const language of ['en', 'ar', 'tr'] as const) test(`localized overlay, keyboard controls, mobile full screen and draft persistence in ${language}`, async ({ page }) => {
  test.setTimeout(65_000); const copy = JSON.parse(readFileSync(`client/src/locales/${language}/translation.json`, 'utf8')); await page.goto('/lab'); await page.evaluate(lang => localStorage.setItem('saucelab.language', lang), language); await page.reload();
  for (const [width, height] of [[1440,810],[1366,768],[1920,1080],[390,844],[320,800]] as const) {
    await page.setViewportSize({ width, height }); const trigger = page.getByRole('button', { name: copy.assistant.chat, exact: true }); await trigger.scrollIntoViewIfNeeded(); const before = await photoBox(page), bytes = await draftBytes(page);
    await trigger.click(); await expect(page.locator('html')).toHaveAttribute('dir', language === 'ar' ? 'rtl' : 'ltr'); await expect(page.getByRole('dialog', { name: copy.assistant.polish.brand, exact: true })).toBeVisible(); await expect(page.locator('.assistant-header-status')).toContainText(copy.assistant.polish.status.unconfigured);
    const after = await photoBox(page); for (const key of ['x','y','width','height'] as const) expect(Math.abs(before[key] - after[key])).toBeLessThanOrEqual(1);
    const box = (await page.locator('.assistant-drawer').boundingBox())!; expect(box.width).toBe(width <= 650 ? width : 464); expect(box.height).toBe(height); expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await grantAssistantConsent(page,language); await page.getByRole('button', { name: new RegExp(copy.assistant.polish.suggestions.create.title) }).click(); if((await page.locator('#assistant-message').inputValue()).trim())await page.locator('.assistant-send').click(); await expect(page.locator('.assistant-error')).toContainText(copy.assistant.errors.notConfigured);
    await page.getByRole('button', { name: copy.assistant.newChat, exact: true }).focus(); await page.keyboard.press('Shift+Tab'); expect(await page.evaluate(() => Boolean(document.activeElement?.closest('.assistant-drawer')))).toBe(true);
    if (width === 1440 || width === 390) await page.screenshot({ path: `${evidence}/${language}-${width}-drawer.png` });
    await page.keyboard.press('Escape'); await expect(trigger).toBeFocused(); expect(await draftBytes(page)).toBe(bytes);
  }
  await page.reload(); await expect(page.locator('html')).toHaveAttribute('lang', language);
});

test.beforeEach(async({page})=>{await installAssistantReadFixtures(page);});
