import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import { mkdir, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { MongoMemoryServer } from 'mongodb-memory-server-core';
import { blankExperimentScores, type ExperimentInput, type AdminExperiment, publicExperimentSchema } from '@saucelab/shared';
process.env.MONGODB_URI = '';
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = randomBytes(48).toString('base64url');
process.env.CLIENT_URL = 'http://localhost:5173';
process.env.EMAIL_PROVIDER = '';
process.env.BREVO_API_KEY = '';
process.env.BREVO_SENDER_EMAIL = '';
process.env.EMAIL_VERIFICATION_SECRET = '';
process.env.AI_PROVIDER = 'gemini';
process.env.GEMINI_API_KEY = '';
const cache = resolve('../.cache');
await mkdir(cache, { recursive: true });
const mongo = await MongoMemoryServer.create({ binary: { downloadDir: resolve(cache, 'mongodb-binaries') }, instance: { ip: '127.0.0.1', dbName: 'saucelab_experiments_isolated' } });
const { env } = await import('../src/config/env.js');
const { connectDatabase, disconnectDatabase } = await import('../src/config/database.js');
const { app } = await import('../src/app.js');
const { UserModel } = await import('../src/models/User.js');
const { prepareSession, csrfToken } = await import('../src/services/sessions.js');
const { seedApprovedProducts } = await import('../src/services/seedProducts.js');
const { setExperimentAdmin } = await import('../src/scripts/experimentAdmin.js');
const { experimentWriteLimiter } = await import('../src/routes/experiments.js');
beforeEach(() => experimentWriteLimiter.resetKey('127.0.0.1'));
type Account = {
    id: string;
    cookie: string;
    csrf: string;
};
let admin: Account, user: Account, server: Server, base: string, record: AdminExperiment;
const source: ExperimentInput = { title: { en: 'Isolated trial one', ar: '', tr: '' }, description: { en: 'Synthetic isolated fixture; not real evidence.', ar: '', tr: '' }, performedAt: null, team: 'Test fixture team', evidence: 'real', evidenceNotes: 'Fixture only; not actual experimental evidence.', youtubeUrl: 'https://youtu.be/M7lc1UVf-VE', poster: null, durationSeconds: 15, entries: [{ ingredientId: 'mayonnaise', sourceType: 'progress-product', grams: 50 }, { ingredientId: 'hot-chili', sourceType: 'progress-product', grams: 50 }], preparation: ['Test fixture step'], tasters: [], tasterConsent: false };
async function account() { const id = randomUUID(), session = await prepareSession(id); await UserModel.create({ userId: id, name: 'Isolated Experiment Tester', email: id + '@example.invalid', passwordHash: 'isolated-placeholder-hash-not-for-login', accountType: 'personal', preferredLanguage: 'en', restaurant: null, emailVerified: true, emailVerifiedAt: new Date(), sessions: [session.record] }); return { id, cookie: 'saucelab_session=' + session.token, csrf: csrfToken(session.id) }; }
async function call(path: string, method = 'GET', body?: unknown, who: Account | null = admin, extra: Record<string, string> = {}) { return fetch(base + '/api' + path, { method, headers: { Origin: 'http://localhost:5173', 'Content-Type': 'application/json', ...(who ? { Cookie: who.cookie, 'X-CSRF-Token': who.csrf } : {}), ...extra }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) }); }
async function action(kind: string, extra: Record<string, unknown> = {}) { const res = await call('/admin/experiments/' + record.id + '/' + kind, 'POST', { version: record.web.version, ...extra }); if (res.status === 200)
    record = (await res.clone().json()).data; return res; }
before(async () => { env.MONGODB_URI = mongo.getUri(); assert.ok(env.MONGODB_URI.startsWith('mongodb://127.0.0.1:')); await connectDatabase(); await seedApprovedProducts(); admin = await account(); user = await account(); server = createServer(app); await new Promise<void>(r => server.listen(0, '127.0.0.1', r)); const a = server.address(); if (!a || typeof a === 'string')
    throw Error('No port'); base = 'http://127.0.0.1:' + a.port; });
after(async () => { if (server)
    await new Promise<void>(r => server.close(() => r())); await disconnectDatabase(); await mongo.stop(); });
test('deny-by-default administrator grants, guest/user authorization and unchanged account types', async () => { assert.equal((await call('/admin/experiments', 'GET', undefined, null)).status, 401); assert.equal((await call('/admin/experiments')).status, 403); assert.equal((await (await call('/experiments/access')).json()).data.admin, false); await setExperimentAdmin(admin.id, true); assert.equal((await call('/admin/experiments')).status, 200); assert.equal((await call('/admin/experiments', 'POST', source, user)).status, 403); assert.equal((await call('/admin/experiments/x', 'DELETE', { version: 1 }, user)).status, 403); assert.equal((await UserModel.findOne({ userId: admin.id }).orFail()).accountType, 'personal'); await setExperimentAdmin(admin.id, false); assert.equal((await call('/admin/experiments')).status, 403); await setExperimentAdmin(admin.id, true); });
test('new drafts persist with no invented dates; public readers cannot discover drafts', async () => { const res = await call('/admin/experiments', 'POST', source); assert.equal(res.status, 201, await res.clone().text()); record = (await res.json()).data; assert.equal(record.web.publication, 'draft');assert.equal(record.web.youtubeId,'M7lc1UVf-VE');assert.equal(record.web.metricScale,'0-10');assert.equal(record.web.metricDefinitionVersion,'saucelab-tasting-v1'); assert.equal(record.web.input.performedAt, null); assert.equal(record.web.prediction, null); assert.equal((await call('/experiments/' + record.id, 'GET', undefined, null)).status, 404); assert.deepEqual((await (await call('/experiments', 'GET', undefined, null)).json()).data, []); assert.equal((await (await call('/admin/experiments')).json()).data.length, 1); });
test('strict video/ingredient/evidence validation, origin, CSRF and stale edits', async () => { for (const extra of [{ ownerId: user.id }, { publication: 'published' }, { verificationStatus: 'verified' }, { prediction: { heat: 9 } }, { youtubeUrl: 'https://youtube.com.evil.invalid/watch?v=M7lc1UVf-VE' }, { entries: [{ ...source.entries[0], ingredientId: 'unknown' }] }, { entries: [{ ...source.entries[0], grams: 0.001 }] }, { entries: [source.entries[0], source.entries[0]] }, { tasters: [{ alias: 'T1', scores: { ...blankExperimentScores(), heat: 11 } }], tasterConsent: true }])
    assert.equal((await call('/admin/experiments', 'POST', { ...source, ...extra })).status, 400); assert.equal((await call('/admin/experiments', 'POST', source, admin, { 'X-CSRF-Token': '' })).status, 403); assert.equal((await call('/admin/experiments', 'POST', source, admin, { Origin: 'https://untrusted.invalid' })).status, 403); assert.equal((await call('/admin/experiments/' + record.id, 'PATCH', { version: 99, input: source })).status, 409); const incomplete=await call('/admin/experiments','POST',{...source,youtubeUrl:''});assert.equal(incomplete.status,201);const missing=(await incomplete.json()).data;assert.equal((await call('/admin/experiments/'+missing.id+'/publish','POST',{version:missing.web.version})).status,409);await call('/admin/experiments/'+missing.id,'DELETE',{version:missing.web.version}); });
test('prospective stored estimates and actual tasting averages stay separate; aliases never leak', async () => { assert.equal((await action('prediction')).status, 200); const captured = record.web.prediction!.capturedAt; const input = { ...source, performedAt: new Date(Math.max(Date.now(), Date.parse(captured) + 1)).toISOString(), tasters: [{ alias: 'PRIVATE_A', scores: { ...blankExperimentScores(), heat: 8, taste: 0 } }, { alias: 'PRIVATE_B', scores: { ...blankExperimentScores(), heat: 6 } }], tasterConsent: true }; const update = await call('/admin/experiments/' + record.id, 'PATCH', { version: record.web.version, input }); assert.equal(update.status, 200); record = (await update.json()).data; assert.equal(record.web.prediction!.capturedAt, captured); assert.equal((await action('prediction')).status, 409); assert.equal((await action('publish')).status, 200); assert.equal((await action('publish', { confirmPublic: true, confirmEvidence: true })).status, 200); const res = await call('/experiments/' + record.id, 'GET', undefined, null); assert.equal(res.status, 200); const json = await res.json(), dto = publicExperimentSchema.parse(json.data); assert.equal(dto.metrics.find(m => m.key === 'heat')!.actual, 7); assert.equal(dto.metrics.find(m => m.key === 'taste')!.actual, 0); assert.equal(dto.metrics.find(m => m.key === 'texture')!.actual, null); assert.equal(dto.metrics.find(m => m.key === 'taste')!.predicted, null); assert.equal(typeof dto.metrics.find(m => m.key === 'heat')!.predicted, 'number'); assert.equal(dto.loadability, 'ready'); assert.ok(!JSON.stringify(json).includes('PRIVATE_')); assert.ok(!JSON.stringify(json).includes('alias')); assert.ok(!JSON.stringify(json).includes(admin.id)); });
test('publication, featured filters, preview, search and illustrative material have honest boundaries', async () => { assert.equal((await action('featured', { featured: true })).status, 200); assert.equal((await (await call('/experiments?featured=true&q=trial')).json()).data.length, 1); assert.equal((await call('/experiments?unknown=true')).status, 400); assert.equal((await action('unpublish')).status, 200); assert.equal((await call('/experiments/' + record.id, 'GET', undefined, null)).status, 404); assert.equal((await call('/admin/experiments/' + record.id + '/preview')).status, 200); assert.equal((await action('publish', { confirmPublic: true, confirmEvidence: true })).status, 200); assert.equal((await action('featured', { featured: true })).status, 200); const create = await call('/admin/experiments', 'POST', { ...source, title: { en: 'Illustrative test fixture', ar: '', tr: '' }, evidence: 'illustrative', poster: 'illustrative-6' }); assert.equal(create.status, 201); const illustration = (await create.json()).data; const pub = await call('/admin/experiments/' + illustration.id + '/publish', 'POST', { version: illustration.web.version, confirmPublic: true, confirmEvidence: true }); assert.equal(pub.status, 200); const dto = (await (await call('/experiments/' + illustration.id)).json()).data; assert.equal(dto.evidence, 'illustrative'); assert.equal(dto.loadability, 'illustrative'); assert.deepEqual(dto.tasters, []); assert.ok(dto.metrics.every((m: {
    actual: number | null;
}) => m.actual === null)); });
test('unsupported catalog identities and commercial weights are explicitly non-loadable', async () => { const { ProductModel } = await import('../src/models/Product.js'); const product = await ProductModel.findOne({ productId: 'hot-chili' }).orFail(); product.isActive = false; await product.save(); try {
    const dto = (await (await call('/experiments/' + record.id)).json()).data;
    assert.equal(dto.loadability, 'unsupported');
    assert.deepEqual(dto.entries, source.entries);
}
finally {
    product.isActive = true;
    await product.save();
} const created = await call('/admin/experiments', 'POST', { ...source, performedAt: new Date(Date.now() - 60000).toISOString(), entries: [{ ingredientId: 'mayonnaise', sourceType: 'progress-product', grams: 10000 }] }); assert.equal(created.status, 201); let large = (await created.json()).data; const pub = await call('/admin/experiments/' + large.id + '/publish', 'POST', { version: large.web.version, confirmPublic: true, confirmEvidence: true }); assert.equal(pub.status, 200); large = (await pub.json()).data; const dto = (await (await call('/experiments/' + large.id)).json()).data; assert.equal(dto.loadability, 'bowlLimit'); assert.equal(dto.entries[0].grams, 10000); assert.equal((await call('/admin/experiments/' + large.id, 'DELETE', { version: large.web.version })).status, 200); });
test('public visual reference, click-to-play embed, filtering, localization, empty and admin form', async () => {
    const { chromium } = await import('playwright');
    const browser = await chromium.launch({ headless: true });
    try {
        for (let i = 2; i <= 5; i++) {
            const created = await call('/admin/experiments', 'POST', { ...source, title: { en: 'Isolated trial ' + i, ar: '', tr: '' }, youtubeUrl:'https://youtu.be/fixture'+String(i).padStart(4,'0'), performedAt: new Date(Date.now() - 60000).toISOString() });
            assert.equal(created.status, 201);
            const row = (await created.json()).data;
            assert.equal((await call('/admin/experiments/' + row.id + '/publish', 'POST', { version: row.web.version, confirmPublic: true, confirmEvidence: true })).status, 200);
        }
        const context = await browser.newContext({ viewport: { width: 1440, height: 810 }, reducedMotion: 'reduce' });
        const page = await context.newPage();
        const errors: string[] = [];
        page.on('pageerror', e => errors.push(e.message));
        const cachedAuth = await (await call('/auth/me')).json();
        const cachedProducts = await (await call('/products')).json();
        await page.route('**/api/**', async (route) => { const path = new URL(route.request().url()).pathname; if (path === '/api/auth/me') {
            await route.fulfill({ json: cachedAuth });
            return;
        } if (path === '/api/products') {
            await route.fulfill({ json: cachedProducts });
            return;
        } const response = await route.fetch({ url: base + path, headers: { ...route.request().headers(), origin: 'http://localhost:5173', cookie: admin.cookie } }); if (response.status() === 429)
            console.error('Isolated fixture exceeded API request budget'); await route.fulfill({ response }); });
        const posters=await Promise.all([1,2,3,4,5,6].map(i=>readFile(resolve('../client/public/assets/experiments/illustrative-'+i+'.webp'))));
        await page.route('https://i.ytimg.com/**',route=>{const match=/fixture([0-9]+)/.exec(route.request().url());const index=match?Math.min(5,Number(match[1])-1):0;return route.fulfill({contentType:'image/webp',body:posters[index]!});});
        await page.route('https://www.youtube-nocookie.com/embed/**', route => route.fulfill({ contentType: 'text/html', body: '<html><body style="background:#181b16;color:white;display:grid;place-items:center;height:100vh;margin:0"><button onclick="document.body.dataset.playing=1">Isolated player fixture</button></body></html>' }));
        await page.goto('http://localhost:5173/experiments');
        await page.waitForFunction(() => document.querySelectorAll('.sx-card').length === 6);
        assert.equal(await page.locator('iframe').count(), 0);
        await page.locator('.sx-detail .sx-thumb').click();
        await page.locator('iframe').waitFor();
        assert.match(await page.locator('iframe').getAttribute('src') ?? '', /^https:\/\/www.youtube-nocookie.com\/embed\/[A-Za-z0-9_-]{11}\?autoplay=1$/);
        await page.frameLocator('iframe').getByRole('button', { name: 'Isolated player fixture' }).click();
        assert.equal(await page.frameLocator('iframe').locator('body').getAttribute('data-playing'), '1');
        assert.match(await page.locator('.sx-video-fallback').getAttribute('href') ?? '', /^https:\/\/www.youtube.com\/watch/);
        await page.getByRole('textbox', { name: /^Search experiments/ }).fill('Illustrative');
        assert.equal(await page.locator('.sx-card').count(), 1);
        await page.getByRole('textbox', { name: /^Search experiments/ }).fill('');
        await page.getByLabel('Filter experiments', { exact: true }).selectOption('featured');
        assert.equal(await page.locator('.sx-card').count(), 1);
        await page.getByLabel('Filter experiments', { exact: true }).selectOption('all');
        const evidence = resolve('../test-results/experiments-014');
        await mkdir(evidence, { recursive: true });
        await page.goto('http://localhost:5173/experiments');
        await page.locator('.sx-card').first().waitFor();
        for (const [width, height] of [[1440, 810], [1920, 1080], [768,1024], [390, 844]]) {
            await page.setViewportSize({ width: width!, height: height! });await page.evaluate(async()=>{await document.fonts.ready;await new Promise<void>(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done())));});
            await page.evaluate(async()=>{await document.fonts.ready;await Promise.all(Array.from(document.images).map(i=>i.decode().catch(()=>undefined)));});await page.screenshot({ path: resolve(evidence, 'populated-' + width + '.png'), fullPage: true });
            assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        }
        await page.evaluate(() => localStorage.setItem('saucelab.language', 'ar'));
        await page.reload();
        await page.locator('.sx-card').first().waitFor();
        assert.equal(await page.locator('html').getAttribute('dir'), 'rtl');assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
        await page.screenshot({ path: resolve(evidence, 'arabic-mobile.png'), fullPage: true });
        await page.setViewportSize({ width: 1440, height: 810 });await page.evaluate(async()=>{await document.fonts.ready;await new Promise<void>(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done())));});
        await page.screenshot({ path: resolve(evidence, 'arabic-1440.png'), fullPage: true });
        await page.evaluate(() => localStorage.setItem('saucelab.language', 'tr'));
        await page.reload();
        await page.locator('.sx-card').first().waitFor();
        assert.equal(await page.locator('html').getAttribute('lang'), 'tr');for(const width of [768,390]){await page.setViewportSize({width,height:844});await page.evaluate(async()=>{await document.fonts.ready;await new Promise<void>(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done())));});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.screenshot({path:resolve(evidence,'turkish-'+width+'.png'),fullPage:true});}await page.setViewportSize({width:1440,height:810});await page.evaluate(async()=>{await document.fonts.ready;await new Promise<void>(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done())));});
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        await page.evaluate(() => localStorage.setItem('saucelab.language', 'en'));
        await page.goto('http://localhost:5173/admin/experiments');
        await page.locator('.sx-admin-grid').waitFor();
        await page.screenshot({ path: resolve(evidence, 'admin-1440.png'), fullPage: true });await page.setViewportSize({width:390,height:844});await page.evaluate(async()=>{await document.fonts.ready;await new Promise<void>(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done())));});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.screenshot({path:resolve(evidence,'admin-390.png'),fullPage:true});await page.setViewportSize({width:1440,height:810});await page.evaluate(async()=>{await document.fonts.ready;await new Promise<void>(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done())));});
        await page.getByLabel('Experiment title', { exact: true }).fill('UI draft fixture');
        await page.locator('.sx-additional > summary').click();await page.getByRole('button', { name: 'Add ingredient', exact: true }).click();
        await page.getByRole('button', { name: 'Save draft', exact: true }).click();
        await page.getByRole('status').filter({ hasText: 'Draft saved.' }).waitFor();
        await page.getByLabel('Evidence type', { exact: true }).selectOption('illustrative');
        await page.getByLabel('YouTube video URL', { exact: true }).fill(source.youtubeUrl);
        await page.getByLabel('Evidence notes and limitations', { exact: true }).fill('UI illustrative fixture only');
        await page.getByLabel('Preparation instructions (one step per line)', { exact: true }).fill('UI fixture step');
        await page.getByRole('button', { name: 'Save draft', exact: true }).click();
        await page.getByRole('status').filter({ hasText: 'Draft saved.' }).waitFor();
        await page.getByRole('button', { name: 'Preview saved experiment', exact: true }).click();
        await page.locator('.ml-dialog .sx-exp').waitFor();
        assert.equal(await page.locator('.ml-dialog .sx-actions .green').count(),0);
        await page.keyboard.press('Escape');
        await page.getByRole('button', { name: 'Publish', exact: true }).click();
        await page.getByRole('status').filter({hasText:'Published. The video is now in the experiment library.'}).waitFor();
        await page.getByRole('button', { name: 'Feature experiment', exact: true }).click();
        await page.getByRole('button', { name: 'Remove featured status', exact: true }).waitFor();
        await page.evaluate(async()=>{if(document.activeElement instanceof HTMLElement)document.activeElement.blur();window.scrollTo(0,0);await new Promise<void>(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done())));});await page.screenshot({ path: resolve(evidence, 'admin-published-1440.png'), fullPage: true });
        await page.getByRole('button', { name: 'Unpublish', exact: true }).click();
        await page.getByRole('status').filter({ hasText: 'Experiment updated.' }).waitFor();
        await page.getByRole('button', { name: 'Delete experiment', exact: true }).click();
        await page.keyboard.press('Escape');
        await page.getByRole('button', { name: 'Delete experiment', exact: true }).click();
        await page.locator('.ml-dialog').getByRole('button', { name: 'Delete experiment', exact: true }).click();
        await page.locator('.ml-dialog').waitFor({ state: 'detached' });
        assert.deepEqual(errors, []);
        const guest = await browser.newPage({ viewport: { width: 390, height: 844 } });
        await guest.route('**/api/**', async (route) => { const path = new URL(route.request().url()).pathname; if (path === '/api/experiments') {
            await route.fulfill({ json: { data: [] } });
            return;
        } const response = await route.fetch({ url: base + path, headers: { ...route.request().headers(), origin: 'http://localhost:5173', cookie: '' } }); await route.fulfill({ response }); });
        await guest.goto('http://localhost:5173/experiments');
        await guest.locator('.sx-empty').first().waitFor();
        await guest.screenshot({ path: resolve(evidence, 'empty-mobile.png'), fullPage: true });
        const normal=await browser.newPage();const normalAuth=await(await call('/auth/me','GET',undefined,user)).json();await normal.route('**/api/**',async route=>{const path=new URL(route.request().url()).pathname;if(path==='/api/auth/me'){await route.fulfill({json:normalAuth});return;}if(path==='/api/products'){await route.fulfill({json:cachedProducts});return;}const response=await route.fetch({url:base+path,headers:{...route.request().headers(),origin:'http://localhost:5173',cookie:user.cookie}});await route.fulfill({response});});await normal.goto('http://localhost:5173/admin/experiments');await normal.locator('.sx-admin [role=alert]').waitFor();assert.equal(await normal.locator('.sx-admin-grid').count(),0);
    }
    finally {
        await browser.close();
    }
});
test('public experiment uses unchanged confirmed Lab loader; cancel and undo preserve guest draft', async () => { const { chromium } = await import('playwright'); const browser = await chromium.launch({ headless: true }); try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 810 }, reducedMotion: 'reduce' });
    const products = await (await call('/products')).json();
    await page.route('**/api/**', async (route) => { const path = new URL(route.request().url()).pathname; if (path === '/api/auth/me') {
        await route.fulfill({ status: 401, json: { error: { code: 'UNAUTHENTICATED', message: 'Guest fixture' } } });
        return;
    } if (path === '/api/products') {
        await route.fulfill({ json: products });
        return;
    } const response = await route.fetch({ url: base + path, headers: { ...route.request().headers(), origin: 'http://localhost:5173', cookie: '' } }); if (response.status() === 429)
        console.error('Isolated fixture exceeded API request budget'); await route.fulfill({ response }); });
    await page.goto('http://localhost:5173/lab');
    await page.getByRole('button', { name: 'Select Real Mayonnaise', exact: true }).click();
    await page.getByLabel('Quantity (g)', { exact: true }).fill('7');
    await page.getByRole('button', { name: 'Add to Bowl', exact: true }).click();
    await page.waitForFunction(() => document.querySelector('[data-testid="mixture-total"]')?.textContent === '7g');
    const before = await page.evaluate(() => localStorage.getItem('saucelab.lab.v1.guest'));
    await page.goto('http://localhost:5173/experiments');const card=page.locator('.sx-card').filter({has:page.getByRole('heading',{name:record.web.input.title.en,exact:true})});await card.getByRole('button',{name:'Load in Lab',exact:true}).click();
    await page.getByRole('button', { name: 'Confirm and load experiment', exact: true }).waitFor();
    await page.keyboard.press('Escape');
    assert.equal(await page.evaluate(() => localStorage.getItem('saucelab.lab.v1.guest')), before);
    await page.goto('http://localhost:5173/lab?experiment=' + record.id);
    await page.getByRole('button', { name: 'Confirm and load experiment', exact: true }).click();
    await page.waitForFunction(() => document.querySelector('[data-testid="mixture-total"]')?.textContent === '100g');
    await page.getByRole('button', { name: 'Undo', exact: true }).click();
    await page.waitForFunction(() => document.querySelector('[data-testid="mixture-total"]')?.textContent === '7g');
}
finally {
    await browser.close();
} });
test('managed metadata cannot weaken verified-evidence dates, procedures or immutability',async()=>{const {ExperimentModel}=await import('../src/models/Experiment.js');const {assignExperiment}=await import('../src/services/experiments.js');const invalid=new ExperimentModel();assignExperiment(invalid,source);invalid.verificationStatus='verified';invalid.actualResults.colorObservation='Isolated synthetic observation';invalid.dataSources=[{type:'experiment',reference:'Isolated synthetic fixture only',verifiedAt:new Date().toISOString()}];await assert.rejects(()=>invalid.validate());const valid=new ExperimentModel();assignExperiment(valid,{...source,title:{en:'Isolated immutable fixture',ar:'',tr:''},performedAt:new Date().toISOString(),preparation:['Isolated fixture procedure']});valid.verificationStatus='verified';valid.actualResults.colorObservation='Isolated synthetic observation';valid.dataSources=[{type:'experiment',reference:'Isolated synthetic fixture only',verifiedAt:new Date().toISOString()}];await valid.save();assert.equal((await call('/admin/experiments/'+valid.experimentId,'DELETE',{version:valid.web!.version})).status,409);assert.equal((await call('/admin/experiments/'+valid.experimentId,'PATCH',{version:valid.web!.version,input:source})).status,409);});
test('delete removes managed records while normal users and missing versions cannot mutate', async () => { assert.equal((await call('/admin/experiments/' + record.id, 'DELETE', { version: record.web.version }, user)).status, 403); assert.equal((await call('/admin/experiments/' + record.id, 'DELETE', {})).status, 400); assert.equal((await call('/admin/experiments/' + record.id, 'DELETE', { version: record.web.version })).status, 200); assert.equal((await call('/experiments/' + record.id)).status, 404); });
