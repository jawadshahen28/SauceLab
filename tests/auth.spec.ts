import { test, expect } from '@playwright/test';
import { createServer, type Server } from 'node:http';
import { randomBytes } from 'node:crypto';
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { resolve, sep } from 'node:path';
import { MongoMemoryServer } from 'mongodb-memory-server-core';
import { readFileSync } from 'node:fs';
import { safeReturnDestination } from '../client/src/features/auth/formHelpers.js';
import { testInbox } from '../server/tests/emailFixture.js';
import type { EmailProvider } from '../server/src/services/email/EmailService.js';
import { seedProducts } from '@saucelab/shared';

// Browser auth writes are routed only to this fresh loopback database/API.
// Live Atlas credentials are replaced before any backend module is imported.
process.env.MONGODB_URI = ''; process.env.JWT_SECRET = randomBytes(48).toString('base64url'); process.env.NODE_ENV = 'test'; process.env.CLIENT_URL = 'http://localhost:5173';
process.env.EMAIL_PROVIDER=''; process.env.BREVO_API_KEY=''; process.env.BREVO_SENDER_EMAIL=''; process.env.EMAIL_VERIFICATION_SECRET=randomBytes(48).toString('base64url');
let mongo: MongoMemoryServer; let server: Server; let base: string; let path: string; let disconnect: () => Promise<void>;
const root = resolve('.cache');
const password = 'Browser-only-Fixture42!';
const inbox = testInbox(); let installProvider: (provider: EmailProvider) => void; let resetLimits: () => void; let Users: typeof import('../server/src/models/User.js').UserModel;
test.beforeAll(async () => {
  await mkdir(root, { recursive: true }); path = await mkdtemp(resolve(root, 'auth-browser-'));
  if (!path.startsWith(root + sep)) throw new Error('Unsafe test path');
  mongo = await MongoMemoryServer.create({ binary: { downloadDir: resolve(root, 'mongodb-binaries') }, instance: { dbName: 'saucelab_auth_browser', dbPath: path, ip: '127.0.0.1' } });
  const { env } = await import('../server/src/config/env.js'); env.MONGODB_URI = mongo.getUri('saucelab_auth_browser');
  if (!/^mongodb:\/\/127\.0\.0\.1:/.test(env.MONGODB_URI)) throw new Error('Not an isolated database');
  const database = await import('../server/src/config/database.js'); disconnect = database.disconnectDatabase; await database.connectDatabase();
  const { app } = await import('../server/src/app.js'); server = createServer(app);
  // Screenshot/layout steps can outlast Node's short default idle timeout.
  server.keepAliveTimeout=60_000;
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  const email = await import('../server/src/services/email/EmailService.js'); installProvider=email.setEmailProviderForTests; installProvider(inbox.provider);
  const routes=await import('../server/src/routes/auth.js'); resetLimits=()=>{for(const limiter of [routes.registerLimiter,routes.credentialLimiter,routes.verificationLimiter,routes.resendLimiter,routes.profileLimiter])limiter.resetKey('127.0.0.1');};
  Users=(await import('../server/src/models/User.js')).UserModel;
  const address = server.address(); if (!address || typeof address === 'string') throw new Error('No address'); base = `http://127.0.0.1:${address.port}`;
});
test.beforeEach(async ({ page }) => {
  resetLimits(); installProvider(inbox.provider);
  // Auth UI fixtures use the canonical catalog without spending the live API's
  // shared per-IP budget. Dedicated Lab/API tests retain live catalog coverage.
  await page.route('**/api/products',(route)=>route.fulfill({json:{data:seedProducts,meta:{count:10,total:10,source:'mongodb'}}}));
  await page.route(/\/api\/(auth|users)\//, async (route) => {
    // Playwright can reuse a socket just as the isolated Node server expires it.
    // Retry ECONNRESET once for read-only requests; never replay mutations/mail.
    const response = await route.fetch({ url: base + new URL(route.request().url()).pathname, maxRedirects: 0, maxRetries: route.request().method()==='GET'?1:0 });
    await route.fulfill({ response });
  });
});
test.afterAll(async () => { if (server) await new Promise<void>((done) => server.close(() => done())); await disconnect?.(); await mongo?.stop(); if (path?.startsWith(root + sep)) await rm(path, { recursive: true, force: true }); });

test('completed blend survives guest verification, account refresh and intentional login without crossing account boundaries', async ({ page }) => {
  test.setTimeout(90_000); await page.emulateMedia({ reducedMotion: 'reduce' });
  async function guestBlend() {
    await page.goto('/lab?product=barbecue');
    await page.getByRole('button', { name: 'Add to Bowl', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Add to Bowl', exact: true })).toBeEnabled();
    await page.getByRole('button', { name: 'Select Real Mayonnaise', exact: true }).click();
    await expect(page.locator('.selected-bottle-stage h2')).toHaveText('Real Mayonnaise');
    await page.getByLabel('Quantity (g)', { exact: true }).fill('50');
    await page.getByRole('button', { name: 'Add to Bowl', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Mix Sauce', exact: true })).toBeEnabled();
    await page.getByRole('button', { name: 'Mix Sauce', exact: true }).click();
    await expect(page.locator('[data-mixing-status]')).toHaveAttribute('data-mixing-status', 'mixed');
    await expect(page.getByTestId('mixture-total')).toHaveText('75g');
  }
  await guestBlend(); const email = 'mixing-account-fixture@example.invalid';
  await page.goto('/register');
  for (const [name, value] of Object.entries({ name: 'Mixing Fixture', email, password, confirmPassword: password })) await page.locator(`input[name="${name}"]`).fill(value);
  await page.locator('form .auth-submit').click(); await expect(page).toHaveURL(/\/verify-email/); await page.reload();
  await page.locator('.otp-input').fill(inbox.code(email)); await page.locator('form .auth-submit').click(); await expect(page).toHaveURL('/profile');
  await page.goto('/lab'); await expect(page.locator('[data-mixing-status]')).toHaveAttribute('data-mixing-status', 'mixed');
  await page.reload(); await expect(page.getByTestId('mixture-total')).toHaveText('75g'); await expect(page.locator('[data-mixing-status]')).toHaveAttribute('data-mixing-status', 'mixed');
  await page.goto('/profile'); await page.getByRole('button', { name: 'Sign Out', exact: true }).click(); await expect(page).toHaveURL('/');
  await page.goto('/lab'); await expect(page.getByTestId('mixture-total')).toHaveText('0g'); await expect(page.locator('[data-mixing-status]')).toHaveAttribute('data-mixing-status', 'empty');
  await guestBlend();
  // Catalog latency must not postpone durable transfer of validated guest work.
  let releaseCatalog:()=>void=()=>{};const catalogGate=new Promise<void>((resolve)=>{releaseCatalog=resolve;});
  await page.route('**/api/products',async(route)=>{await catalogGate;await route.fulfill({json:{data:seedProducts,meta:{count:10,total:10,source:'mongodb'}}});});
  try {
    await page.goto('/login'); await page.getByLabel('Email address', { exact: true }).fill(email); await page.getByLabel('Password', { exact: true }).fill(password);
    await page.getByRole('button', { name: 'Sign In', exact: true }).click(); await expect(page).toHaveURL('/profile'); await page.goto('/lab');
    await expect(page.getByTestId('mixture-total')).toHaveText('75g'); await expect(page.locator('[data-mixing-status]')).toHaveAttribute('data-mixing-status', 'mixed');
  } finally {releaseCatalog();}
});

test('personal registration, profile persistence, restaurant upgrade, password change, login, restoration and logout', async ({ page, context }) => {
  test.setTimeout(60_000);
  await page.goto('/profile'); await expect(page).toHaveURL(/\/login\?returnTo=%2Fprofile/);
  await page.getByRole('link', { name: 'Create Account', exact: true }).click();
  await page.getByLabel('Full name', { exact: true }).fill('Browser Fixture'); await page.getByLabel('Email address', { exact: true }).fill('personal-browser@example.invalid');
  await page.getByLabel('Password', { exact: true }).fill(password); await page.getByLabel('Confirm password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Show Password', exact: true }).click(); await expect(page.getByLabel('Password', { exact: true })).toHaveAttribute('type', 'text');
  await page.getByRole('button', { name: 'Create Account', exact: true }).click(); await expect(page).toHaveURL(/\/verify-email/);
  await page.getByLabel('Six-digit verification code', {exact:true}).fill(inbox.code('personal-browser@example.invalid')); await page.getByRole('button',{name:'Verify Email',exact:true}).click(); await expect(page).toHaveURL('/profile');
  const cookies = await context.cookies(); const cookie = cookies.find((item) => item.name === 'saucelab_session'); expect(cookie?.httpOnly).toBe(true); expect(cookie?.sameSite).toBe('Lax');
  await page.reload(); await expect(page).toHaveURL('/profile'); await expect(page.getByLabel('Full name', {exact:true})).toHaveValue('Browser Fixture');
  await page.getByRole('button', { name: 'Account menu for Browser Fixture' }).click(); await page.getByRole('link', { name: 'Profile & Settings', exact: true }).click();
  await page.getByLabel('Full name', { exact: true }).fill('Updated Browser Fixture'); await page.getByLabel('Upgrade to a Restaurant account').check();
  await page.getByRole('button', { name: 'Save profile', exact: true }).click(); await expect(page.locator('[aria-invalid="true"]')).not.toHaveCount(0);
  await page.getByLabel('Restaurant name', { exact: true }).fill('Browser Test Kitchen'); await page.getByLabel('Business type', { exact: true }).fill('Restaurant'); await page.getByLabel('Country', { exact: true }).fill('Türkiye');
  await page.getByRole('button', { name: 'Save profile', exact: true }).click(); await expect(page.getByRole('status')).toHaveText('Your profile has been saved.');
  await page.reload(); await expect(page.getByLabel('Full name', { exact: true })).toHaveValue('Updated Browser Fixture'); await expect(page.getByLabel('Restaurant name', { exact: true })).toHaveValue('Browser Test Kitchen');
  await page.setViewportSize({ width: 1440, height: 1000 }); await page.screenshot({ path: 'test-results/profile-en-1440.png', fullPage: true });
  await page.getByLabel('Current password', { exact: true }).fill(password); await page.getByLabel('Password', { exact: true }).fill('Changed-browser-password42!'); await page.getByLabel('Confirm password', { exact: true }).fill('Changed-browser-password42!');
  await page.getByRole('button', { name: 'Change password', exact: true }).click(); await expect(page).toHaveURL('/login?notice=password-changed'); await expect(page.getByRole('status')).toContainText('Password changed');
  await page.getByLabel('Email address', { exact: true }).fill('personal-browser@example.invalid'); await page.getByLabel('Password', { exact: true }).fill('Changed-browser-password42!'); await page.getByRole('button', { name: 'Sign In', exact: true }).click(); await expect(page).toHaveURL('/profile');
  expect(await page.evaluate(() => Object.keys(localStorage).every((key)=>key==='saucelab.language'||key.startsWith('saucelab.lab.v1.')))).toBe(true);
  await page.getByRole('button', { name: 'Sign Out', exact: true }).click(); await expect(page).toHaveURL('/'); await page.goto('/profile'); await expect(page).toHaveURL(/\/login\?returnTo=/);
});

test('restaurant registration validates required fields on mobile and persists business information', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 }); await page.goto('/register');
  await page.getByRole('radio', { name: /Restaurant/ }).check(); await page.getByLabel('Full name', { exact: true }).fill('Kitchen Owner'); await page.getByLabel('Email address', { exact: true }).fill('restaurant-browser@example.invalid');
  await page.getByLabel('Password', { exact: true }).fill(password); await page.getByLabel('Confirm password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Create Account', exact: true }).click(); await expect(page.locator('[aria-invalid="true"]')).toHaveCount(3);
  await page.getByLabel('Restaurant name', { exact: true }).fill('Restaurant Browser Fixture'); await page.getByLabel('Business type', { exact: true }).fill('Cafe'); await page.getByLabel('Country', { exact: true }).fill('Türkiye');
  await page.getByRole('button', { name: 'Create Account', exact: true }).click(); await expect(page).toHaveURL(/\/verify-email/);
  await page.getByLabel('Six-digit verification code',{exact:true}).fill(inbox.code('restaurant-browser@example.invalid')); await page.getByRole('button',{name:'Verify Email',exact:true}).click(); await expect(page).toHaveURL('/profile'); await expect(page.getByLabel('Restaurant name', { exact: true })).toHaveValue('Restaurant Browser Fixture');
  await expect(page.getByLabel('Upgrade to a Restaurant account')).toHaveCount(0);
  await page.getByLabel('Preferred language', { exact: true }).selectOption('ar'); await page.getByRole('button', { name: 'Save profile', exact: true }).click(); await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await page.reload(); await expect(page.locator('html')).toHaveAttribute('lang', 'ar'); await expect(page.getByRole('heading', { level: 1 })).toHaveText('الملف الشخصي والإعدادات');
  await page.screenshot({ path: 'test-results/profile-ar-390.png', fullPage: true });
});

test('safe return destinations, guest exploration, errors and clean success UI', async ({ page }) => {
  for (const value of ['https://untrusted.example', '//untrusted.example', '/%2funtrusted.example', '/profile?redirect=external', '/login', null]) expect(safeReturnDestination(value)).toBe('/profile');
  expect(safeReturnDestination('/my-lab')).toBe('/my-lab'); expect(safeReturnDestination('/settings')).toBe('/settings');
  await page.goto('/login?returnTo=https://untrusted.example'); await page.getByLabel('Email address', { exact: true }).fill('missing@example.invalid'); await page.getByLabel('Password', { exact: true }).fill(password); await page.getByRole('button', { name: 'Sign In', exact: true }).click(); await expect(page.getByRole('alert')).toHaveText('Email or password is incorrect.');
  await page.getByRole('link', { name: 'Continue as Guest', exact: true }).click(); await expect(page).toHaveURL('/');
  await page.goto('/products'); await expect(page.locator('.catalog-card')).toHaveCount(10); await expect(page.locator('.source-database')).toHaveCount(0); await expect(page.locator('.connection-details')).toHaveCount(0);
  await page.goto('/lab'); await expect(page).toHaveURL('/lab');
});

for (const language of ['en', 'ar', 'tr'] as const) {
  test(`localized auth forms and responsive layouts in ${language}`, async ({ page }) => {
    const strings = JSON.parse(readFileSync(`client/src/locales/${language}/translation.json`, 'utf8')).auth as Record<string, string>;
    await page.addInitScript((language) => localStorage.setItem('saucelab.language', language), language);
    for (const width of [1440, 390, 320]) {
      await page.setViewportSize({ width, height: 900 });
      for (const path of ['/login', '/register']) {
        await page.goto(path); await expect(page.locator('html')).toHaveAttribute('lang', language); await expect(page.locator('html')).toHaveAttribute('dir', language === 'ar' ? 'rtl' : 'ltr');
        await expect(page.getByRole('heading', { level: 1 })).toHaveText(strings[path === '/login' ? 'loginTitle' : 'registerTitle']!);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        await page.screenshot({ path: `test-results/${path.slice(1)}-${language}-${width}.png`, fullPage: true });
      }
    }
  });
}

test('pending verification restores after refresh, blocks protected features, resumes through login and shows the verified badge',async({page})=>{
 const email='pending-browser@example.invalid'; await page.goto('/register');
 for(const [name,value] of Object.entries({name:'Pending Fixture',email,password,confirmPassword:password}))await page.locator(`input[name="${name}"]`).fill(value);
 await page.locator('form .auth-submit').click(); await expect(page).toHaveURL(/\/verify-email/); expect(page.url().includes(email)).toBe(false);
 await expect(page.getByRole('button',{name:/Resend in/})).toBeDisabled(); await page.reload(); await expect(page.locator('.otp-input')).toBeVisible();
 await page.goto('/profile'); await expect(page).toHaveURL('/verify-email?returnTo=%2Fprofile'); await expect(page.locator('.profile-section')).toHaveCount(0);
 const sent=inbox.messages.length; await page.goto('/login'); await page.locator('input[name="email"]').fill(email); await page.locator('input[name="password"]').fill(password); await page.locator('form .auth-submit').click(); await expect(page).toHaveURL(/\/verify-email/); expect(inbox.messages.length).toBe(sent);
 const correct=inbox.code(email); await page.locator('.otp-input').fill(correct==='999999'?'888888':'999999'); await page.locator('form .auth-submit').click(); await expect(page.getByRole('alert')).toContainText('code is incorrect');
 await page.locator('.otp-input').fill(correct); await page.locator('form .auth-submit').click(); await expect(page).toHaveURL('/profile'); await expect(page.locator('.verified-email-badge')).toHaveText('Verified');
});

test('delivery failures stay pending and recover through explicit resend; changing an incorrect email never edits the pending account',async({page})=>{
 installProvider({async send(){throw new Error('isolated provider rejection');}});
 const email='delivery-browser@example.invalid'; await page.goto('/register'); for(const [name,value] of Object.entries({name:'Delivery Fixture',email,password,confirmPassword:password}))await page.locator(`input[name="${name}"]`).fill(value);
 await page.locator('form .auth-submit').click(); await expect(page).toHaveURL(/\/verify-email/); await expect(page.getByRole('alert')).toContainText('could not be sent');
 expect((await Users.findOne({email}).orFail()).emailVerified).toBe(false);
 await Users.collection.updateOne({email},{$set:{'verificationChallenge.resendAt':new Date(0)}}); installProvider(inbox.provider); await page.reload();
 await page.getByRole('button',{name:'Resend Code',exact:true}).click(); await expect(page.getByRole('status')).toContainText('accepted for delivery');
 await page.getByRole('button',{name:'Use a different email',exact:true}).click(); await expect(page).toHaveURL(/\/register/); expect(await Users.countDocuments({email})).toBe(1);
 await page.goto('/'); await expect(page.getByRole('heading',{level:1})).toHaveText('Mix. Predict. Innovate.');
});

for(const language of ['en','ar','tr'] as const) test(`verification interface is localized and accessible on mobile in ${language}`,async({page})=>{
 const strings=JSON.parse(readFileSync(`client/src/locales/${language}/translation.json`,'utf8')).verification as Record<string,string>;
 await page.addInitScript((language)=>localStorage.setItem('saucelab.language',language),language); await page.setViewportSize({width:390,height:844});
 const email=`otp-${language}-browser@example.invalid`; await page.goto('/register'); for(const [name,value] of Object.entries({name:'Localized Fixture',email,password,confirmPassword:password}))await page.locator(`input[name="${name}"]`).fill(value);
 await page.locator('form .auth-submit').click(); await expect(page).toHaveURL(/\/verify-email/); await expect(page.getByRole('heading',{level:1})).toHaveText(strings.title!); await expect(page.locator('.otp-input')).toHaveAttribute('dir','ltr'); await expect(page.locator('.otp-input')).toHaveAttribute('autocomplete','one-time-code'); await expect(page.locator('html')).toHaveAttribute('dir',language==='ar'?'rtl':'ltr');
 await page.reload(); await expect(page.locator('.otp-input')).toBeVisible(); await expect(page.locator('.source-loading')).toHaveCount(0); expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.screenshot({path:`test-results/verify-email-${language}-390.png`,fullPage:true}); await page.locator('.otp-input').fill(inbox.code(email)); await page.locator('form .auth-submit').click(); await expect(page).toHaveURL('/profile'); await expect(page.locator('.verified-email-badge')).toHaveText(strings.verified!);
});

test('guest mixture survives registration and verification; local account drafts restore privately and do not leak to another account',async({page})=>{
 test.setTimeout(90_000);
 await page.goto('/lab?product=hot-chili');await expect(page.locator('.selected-bottle-stage h2')).toHaveText('Hot Chili Sauce');await page.getByLabel('Quantity (g)',{exact:true}).fill('45');await page.getByRole('button',{name:'Add to Bowl',exact:true}).click();await expect(page.getByTestId('mixture-total')).toHaveText('45g');
 const first='lab-personal-fixture@example.invalid';await page.goto('/register');for(const [name,value]of Object.entries({name:'Local Lab Fixture',email:first,password,confirmPassword:password}))await page.locator(`input[name="${name}"]`).fill(value);await page.locator('form .auth-submit').click();await expect(page).toHaveURL(/\/verify-email/);await page.reload();await expect(page.locator('.otp-input')).toBeVisible();await page.locator('.otp-input').fill(inbox.code(first));await page.locator('form .auth-submit').click();await expect(page).toHaveURL('/profile');
 await page.goto('/lab');await expect(page.getByTestId('mixture-total')).toHaveText('45g');await page.reload();await expect(page.getByTestId('mixture-total')).toHaveText('45g');expect(await page.evaluate(()=>localStorage.getItem('saucelab.lab.v1.guest'))).toBeNull();
 await page.goto('/profile');await page.getByRole('button',{name:'Sign Out',exact:true}).click();await expect(page).toHaveURL('/');await page.goto('/lab');await expect(page.getByTestId('mixture-total')).toHaveText('0g');expect(await page.evaluate(()=>Object.keys(localStorage).filter((key)=>key.startsWith('saucelab.lab.v1.account:')).length)).toBe(0);
 const second='lab-restaurant-fixture@example.invalid';await page.goto('/register');await page.getByRole('radio',{name:/Restaurant/}).check();for(const [name,value]of Object.entries({name:'Other Lab Fixture',email:second,password,confirmPassword:password,businessName:'Isolated Test Kitchen',businessType:'Restaurant',country:'Türkiye'}))await page.locator(`input[name="${name}"]`).fill(value);await page.locator('form .auth-submit').click();await expect(page).toHaveURL(/\/verify-email/);await page.locator('.otp-input').fill(inbox.code(second));await page.locator('form .auth-submit').click();await expect(page).toHaveURL('/profile');
 await page.goto('/lab?product=mustard');await expect(page.getByTestId('mixture-total')).toHaveText('0g');await expect(page.locator('.selected-bottle-stage h2')).toHaveText('Yellow Mustard');await page.getByLabel('Quantity (g)',{exact:true}).fill('12.5');await page.getByRole('button',{name:'Add to Bowl',exact:true}).click();await expect(page.getByTestId('mixture-total')).toHaveText('12.5g');await page.reload();await expect(page.getByTestId('mixture-total')).toHaveText('12.5g');
 const values=await page.evaluate(()=>Object.keys(localStorage).filter((key)=>key.startsWith('saucelab.lab.v1.')).map((key)=>localStorage.getItem(key)!));expect(values.every((value)=>!value.includes('@')&&!value.includes('password')&&!value.includes('csrf'))).toBe(true);
});
