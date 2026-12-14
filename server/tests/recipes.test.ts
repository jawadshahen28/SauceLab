import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import { resolve } from 'node:path';
import { mkdir } from 'node:fs/promises';
import { MongoMemoryServer } from 'mongodb-memory-server-core';
import { savedRecipeSchema } from '@saucelab/shared';
process.env.MONGODB_URI = '';
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = randomBytes(48).toString('base64url');
process.env.CLIENT_URL = 'http://localhost:5173';
process.env.EMAIL_PROVIDER = '';
process.env.BREVO_API_KEY = '';
process.env.GEMINI_API_KEY = '';
process.env.AI_PROVIDER = 'gemini';
const argon2 = await import('argon2');
const fixturePassword = 'Isolated-recipe-Password42!';
const cache = resolve('../.cache');
await mkdir(cache, { recursive: true });
const mongo = await MongoMemoryServer.create({ binary: { downloadDir: resolve(cache, 'mongodb-binaries') }, instance: { ip: '127.0.0.1', dbName: 'saucelab_recipes_isolated' } });
const { env } = await import('../src/config/env.js');
const { connectDatabase, disconnectDatabase } = await import('../src/config/database.js');
const { app } = await import('../src/app.js');
const { UserModel } = await import('../src/models/User.js');
const { seedApprovedProducts } = await import('../src/services/seedProducts.js');
const { prepareSession, csrfToken } = await import('../src/services/sessions.js');
let server: Server, base: string;
type Account = {
    cookie: string;
    csrf: string;
    token: string;
    id: string;
};
let a: Account, b: Account;
async function account(restaurant = false): Promise<Account> { const id = randomUUID(), s = await prepareSession(id); await UserModel.create({ userId: id, name: 'Isolated Test Chef', email: id + '@example.invalid', passwordHash: await argon2.hash(fixturePassword, { type: argon2.argon2id }), accountType: restaurant ? 'restaurant' : 'personal', preferredLanguage: 'en', restaurant: restaurant ? { businessName: 'Isolated Test Kitchen', businessType: 'Restaurant', country: 'T?rkiye', city: null } : null, emailVerified: true, emailVerifiedAt: new Date(), sessions: [s.record] }); return { id, token: s.token, cookie: 'saucelab_session=' + s.token, csrf: csrfToken(s.id) }; }
async function call(path: string, method = 'GET', body?: unknown, user: Account | null = a, headers: Record<string, string> = {}) { return fetch(base + '/api/recipes' + path, { method, headers: { Origin: 'http://localhost:5173', 'Content-Type': 'application/json', ...(user ? { Cookie: user.cookie, 'X-CSRF-Token': user.csrf } : {}), ...headers }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) }); }
const input = { name: 'Isolated Test Sauce', description: 'Fixture only', scope: 'restaurant', entries: [{ ingredientId: 'mayonnaise', sourceType: 'progress-product', grams: 50 }, { ingredientId: 'ketchup', sourceType: 'progress-product', grams: 50 }] };
let recipeId = '';
before(async () => { env.MONGODB_URI = mongo.getUri(); assert.ok(env.MONGODB_URI.startsWith("mongodb://127.0.0.1:")); await connectDatabase(); await seedApprovedProducts(); a = await account(true); b = await account(); server = createServer(app); await new Promise<void>(r => server.listen(0, '127.0.0.1', r)); const addr = server.address(); if (!addr || typeof addr === 'string')
    throw Error('No address'); base = 'http://127.0.0.1:' + addr.port; });
after(async () => { if (server)
    await new Promise<void>(r => server.close(() => r())); await disconnectDatabase(); await mongo.stop(); });
test('private creation, exact quantities, safe DTO and reload persistence', async () => { const res = await call('', 'POST', input); assert.equal(res.status, 201, JSON.stringify(await res.clone().json())); const r = savedRecipeSchema.parse((await res.json()).data); recipeId = r.id; assert.deepEqual(r.entries, input.entries); assert.equal(r.origin, 'user-created'); assert.equal(r.testingStatus, 'untested'); assert.equal(r.favorite, false); assert.equal((await (await call('')).json()).data.length, 1); assert.equal((await (await call('/' + recipeId)).json()).data.id, recipeId); });
test('two-account owner isolation on every endpoint, guests and invalid IDs', async () => { assert.equal((await call('', 'GET', undefined, null)).status, 401); assert.deepEqual((await (await call('', 'GET', undefined, b)).json()).data, []); for (const [suffix, method, body] of [['', 'GET', undefined], ['', 'PATCH', { favorite: true }], ['', 'DELETE', {}], ['/duplicate', 'POST', {}], ['/batch', 'POST', { grams: 1000 }]] as const)
    assert.equal((await call('/' + recipeId + suffix, method, body, b)).status, 404); assert.equal((await call('/bad')).status, 400); });
test('mass assignment, forged evidence, restaurant permission, quantities and CSRF reject', async () => { for (const extra of [{ ownerId: b.id }, { origin: 'ai-generated' }, { testingStatus: 'lab-tested' }, { prediction: {} }, { entries: [] }, { entries: [...input.entries, input.entries[0]] }, { entries: [{ ...input.entries[0], grams: 0.001 }] }, { entries: [{ ...input.entries[0], ingredientId: 'not-real' }] }])
    assert.equal((await call('', 'POST', { ...input, ...extra })).status, 400); assert.equal((await call('', 'POST', input, b)).status, 403); assert.equal((await call('', 'POST', input, a, { 'X-CSRF-Token': '' })).status, 403); assert.equal((await call('', 'POST', input, a, { Origin: 'https://untrusted.invalid' })).status, 403); });
test('favorite, metadata edit, immutable composition, duplicate and exact commercial scaling', async () => { let res = await call('/' + recipeId, 'PATCH', { favorite: true, name: 'Updated fixture' }); assert.equal(res.status, 200); assert.equal((await res.json()).data.favorite, true); assert.equal((await call('/' + recipeId, 'PATCH', { entries: input.entries })).status, 400); res = await call('/' + recipeId + '/duplicate', 'POST', {}); assert.equal(res.status, 201); const copy = (await res.json()).data; assert.notEqual(copy.id, recipeId); assert.deepEqual(copy.entries, input.entries); res = await call('/' + recipeId + '/batch', 'POST', { grams: 10000 }); assert.equal(res.status, 200); const batch = (await res.json()).data; assert.equal(batch.entries.reduce((s: number, e: {
    grams: number;
}) => s + e.grams, 0), 10000); assert.equal(batch.cost, null); const personal = await call('', 'POST', { ...input, scope: 'personal' }, b); const pid = (await personal.json()).data.id; assert.equal((await call('/' + pid + '/batch', 'POST', { grams: 1000 }, b)).status, 403); });
test('private recipe collection survives logout and a new login', async () => { const logout = await fetch(base + '/api/auth/logout', { method: 'POST', headers: { Origin: 'http://localhost:5173', 'Content-Type': 'application/json', Cookie: a.cookie, 'X-CSRF-Token': a.csrf }, body: '{}' }); assert.equal(logout.status, 200); assert.equal((await call('')).status, 401); const login = await fetch(base + '/api/auth/login', { method: 'POST', headers: { Origin: 'http://localhost:5173', 'Content-Type': 'application/json' }, body: JSON.stringify({ email: a.id + '@example.invalid', password: fixturePassword }) }); assert.equal(login.status, 200); const body = await login.json(); a.cookie = login.headers.getSetCookie().find(c => c.startsWith('saucelab_session='))!.split(';')[0]!; a.token = a.cookie.slice('saucelab_session='.length); a.csrf = body.data.csrfToken; assert.equal((await (await call('')).json()).data.length, 2); });
test('populated/empty responsive browser evidence and genuine private API interaction', async () => {
    await call('', 'POST', { ...input, name: 'Isolated Barbecue Mustard', entries: [{ ingredientId: 'barbecue', sourceType: 'progress-product', grams: 60 }, { ingredientId: 'mustard', sourceType: 'progress-product', grams: 40 }] });
    const { chromium } = await import('playwright');
    const browser = await chromium.launch({ headless: true });
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 810 }, reducedMotion: 'reduce' });
    await ctx.addCookies([{ name: 'saucelab_session', value: a.token, domain: 'localhost', path: '/' }]);
    const page = await ctx.newPage();
    const errors: string[] = [];
    page.on('pageerror', e => errors.push(e.message));
    // Every API call goes to this ephemeral MongoDB-backed server, never Atlas/Gemini/Brevo.
    await page.route('**/api/**', async (route) => { const req = route.request(); const response = await route.fetch({ url: base + new URL(req.url()).pathname, headers: { ...req.headers(), origin: 'http://localhost:5173', cookie: a.cookie } }); await route.fulfill({ response }); });
    await page.goto('http://localhost:5173/my-lab');
    await page.locator('.ml-recipe').first().waitFor();
    assert.equal(await page.locator('.ml-recipe').count(), 3);
    await page.reload();
    await page.locator('.ml-recipe').first().waitFor();
    await mkdir(resolve('../test-results/my-lab-013'), { recursive: true });
    for (const [width, height] of [[1440, 810], [1920, 1080], [1366, 768], [390, 844]]) {
        await page.setViewportSize({ width: width!, height: height! });
        await page.screenshot({ path: resolve('../test-results/my-lab-013/populated-' + width + '.png'), fullPage: true });
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    }
    await page.evaluate(() => localStorage.setItem('saucelab.language', 'ar'));
    await page.reload();
    await page.locator('.ml-recipe').first().waitFor();
    assert.equal(await page.locator('html').getAttribute('dir'), 'rtl');
    await page.screenshot({ path: resolve('../test-results/my-lab-013/arabic-mobile.png'), fullPage: true });
    await page.evaluate(() => localStorage.setItem('saucelab.language', 'tr'));
    await page.reload();
    await page.locator('.ml-recipe').first().waitFor();
    assert.equal(await page.locator('html').getAttribute('lang'), 'tr');
    await page.evaluate(() => localStorage.setItem('saucelab.language', 'en'));
    await page.reload();
    await page.locator('.ml-recipe').first().waitFor();
    await page.setViewportSize({ width: 1440, height: 810 });
    await page.locator('.ml-card-actions button').filter({ hasText: 'Compare' }).first().click();
    await page.locator('.ml-dialog select').selectOption({ index: 1 });
    await page.locator('.ml-dialog table').first().waitFor();
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Create Batch Sheet', exact: true }).click();
    const download = page.waitForEvent('download');
    await page.locator('.ml-dialog').getByRole('button', { name: 'Create Batch Sheet', exact: true }).click();
    assert.equal((await download).suggestedFilename(), 'saucelab-batch.txt');
    await page.keyboard.press('Escape');
    await page.locator('.ml-card-actions button').filter({ hasText: 'Open' }).first().click();
    await page.locator('.ml-dialog').waitFor();
    await page.getByRole('button', { name: 'Confirm and open in Lab', exact: true }).click();
    await page.waitForFunction(() => document.querySelector('[data-testid="mixture-total"]')?.textContent === '100g', null, { timeout: 30000 });
    await page.getByRole('button', { name: 'Save Recipe to My Lab', exact: true }).click();
    await page.getByLabel('Name', { exact: true }).fill('Browser saved fixture');
    await page.locator('.ml-dialog').getByRole('button', { name: 'Save recipe', exact: true }).click();
    await page.getByRole('status').filter({ hasText: 'Recipe saved' }).waitFor();
    await page.keyboard.press('Escape');
    await page.goto('http://localhost:5173/my-lab');
    await page.waitForFunction(() => document.querySelectorAll('.ml-recipe').length === 4);
    assert.deepEqual(errors, []);
    await ctx.close();
    const empty = await browser.newContext({ viewport: { width: 1440, height: 810 } });
    const ep = await empty.newPage();
    const fresh = await account();
    await ep.route('**/api/**', async (route) => { const response = await route.fetch({ url: base + new URL(route.request().url()).pathname, headers: { ...route.request().headers(), origin: 'http://localhost:5173', cookie: fresh.cookie } }); await route.fulfill({ response }); });
    await ep.goto('http://localhost:5173/my-lab');
    await ep.locator('.ml-empty').first().waitFor();
    await ep.screenshot({ path: resolve('../test-results/my-lab-013/empty.png'), fullPage: true });
    await browser.close();
});
test('UI favorites, search, filters, edit, duplicate, delete confirmation and unavailable backend', async () => {
    const { chromium } = await import('playwright');
    const browser = await chromium.launch({ headless: true });
    try {
        const ctx = await browser.newContext({ viewport: { width: 1440, height: 810 }, reducedMotion: 'reduce' });
        const page = await ctx.newPage();
        let fail = false;
        await page.route('**/api/**', async (route) => { if (fail && new URL(route.request().url()).pathname === '/api/recipes') {
            await route.abort();
            return;
        } const response = await route.fetch({ url: base + new URL(route.request().url()).pathname, headers: { ...route.request().headers(), origin: 'http://localhost:5173', cookie: a.cookie } }); await route.fulfill({ response }); });
        await page.goto('http://localhost:5173/my-lab');
        await page.waitForFunction(() => document.querySelectorAll('.ml-recipe').length === 4);
        await page.getByRole('button', { name: 'List', exact: true }).click();
        assert.ok(await page.locator('.ml-recipes').evaluate(e => e.classList.contains('list')));
        await page.getByRole('button', { name: 'Grid', exact: true }).click();
        await page.getByRole('button', { name: 'Favorites', exact: true }).first().click();
        await page.waitForFunction(() => document.querySelectorAll('.ml-recipe').length === 1);
        await page.locator('.ml-recipe-title button').click();
        await page.waitForFunction(() => document.querySelectorAll('.ml-recipe').length === 0);
        await page.getByRole('button', { name: 'All Recipes', exact: true }).click();
        await page.waitForFunction(() => document.querySelectorAll('.ml-recipe').length === 4);
        await page.getByRole('button', { name: 'AI Generated', exact: true }).click();
        assert.equal(await page.locator('.ml-recipe').count(), 0);
        await page.getByRole('button', { name: 'All Recipes', exact: true }).click();
        await page.getByLabel('Search recipes', { exact: true }).fill('Browser saved');
        assert.equal(await page.locator('.ml-recipe').count(), 1);
        await page.getByLabel('Search recipes', { exact: true }).fill('');
        await page.locator('.ml-recipe').first().locator('summary').click();
        await page.getByRole('button', { name: 'Edit recipe', exact: true }).first().click();
        await page.getByLabel('Name', { exact: true }).fill('UI edited fixture');
        await page.getByLabel('Description (optional)', { exact: true }).fill('UI metadata verification');
        await page.locator('.ml-dialog').getByRole('button', { name: 'Save recipe', exact: true }).click();
        await page.locator('.ml-dialog').waitFor({ state: 'detached' });
        await page.reload();
        await page.getByRole('heading', { name: 'UI edited fixture', exact: true }).waitFor();
        await page.locator('.ml-card-actions button').filter({ hasText: 'Duplicate' }).first().click();
        await page.waitForFunction(() => document.querySelectorAll('.ml-recipe').length === 5);
        const card = page.locator('.ml-recipe').first();
        await card.locator('summary').click();
        await card.getByRole('button', { name: 'Delete recipe', exact: true }).click();
        await page.keyboard.press('Escape');
        assert.equal(await page.locator('.ml-recipe').count(), 5);
        await card.getByRole('button', { name: 'Delete recipe', exact: true }).click();
        await page.locator('.ml-dialog').getByRole('button', { name: 'Delete recipe', exact: true }).click();
        await page.waitForFunction(() => document.querySelectorAll('.ml-recipe').length === 4);
        fail = true;
        await page.reload();
        await page.locator('.ml-notice[role=alert]').waitFor();
        fail = false;
        await page.locator('.ml-notice').getByRole('button', { name: 'Retry', exact: true }).click();
        await page.waitForFunction(() => document.querySelectorAll('.ml-recipe').length === 4);
    }
    finally {
        await browser.close();
    }
});
test('guest save sign-in and My Lab exploration preserve the original guest draft', async () => {
    const { chromium } = await import('playwright');
    const browser = await chromium.launch({ headless: true });
    try {
        const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
        const page = await ctx.newPage();
        await page.route('**/api/**', async (route) => { const response = await route.fetch({ url: base + new URL(route.request().url()).pathname, headers: { ...route.request().headers(), origin: 'http://localhost:5173', cookie: '' } }); await route.fulfill({ response }); });
        await page.goto('http://localhost:5173/lab');
        await page.getByRole('button', { name: 'Select Real Mayonnaise', exact: true }).click();
        await page.getByLabel('Quantity (g)', { exact: true }).fill('25');
        await page.getByRole('button', { name: 'Add to Bowl', exact: true }).click();
        await page.waitForFunction(() => document.querySelector('[data-testid="mixture-total"]')?.textContent === '25g');
        const draft = await page.evaluate(() => localStorage.getItem('saucelab.lab.v1.guest'));
        assert.ok(draft);
        await page.getByRole('button', { name: 'Save Recipe to My Lab', exact: true }).click();
        await page.locator('.ml-dialog a[href^="/login"]').waitFor();
        await page.keyboard.press('Escape');
        await page.goto('http://localhost:5173/my-lab');
        await page.locator('.ml-page a[href^="/login"]').waitFor();
        assert.equal(await page.evaluate(() => localStorage.getItem('saucelab.lab.v1.guest')), draft);
        await page.screenshot({ path: resolve('../test-results/my-lab-013/guest-mobile.png'), fullPage: true });
    }
    finally {
        await browser.close();
    }
});
test('confirmed deletion persists and other owner collection survives', async () => { assert.equal((await call('/' + recipeId, 'DELETE', {})).status, 200); assert.equal((await call('/' + recipeId)).status, 404); assert.equal((await (await call('', 'GET', undefined, b)).json()).data.length, 1); });
