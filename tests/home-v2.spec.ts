import { test, expect } from '@playwright/test';
import { seedProducts } from '@saucelab/shared';

for (const lang of ['ar', 'en', 'tr']) {
  test(`Home V2 ${lang}: responsive composition, navigation and persistence`, async ({ page }) => {
    test.setTimeout(120_000);
    const errors: string[] = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.route('**/api/**', route => {
      const path = new URL(route.request().url()).pathname;
      if (path === '/api/products') return route.fulfill({ json: { data: seedProducts, meta: { count: 10, total: 10, source: 'mongodb' } } });
      return route.fulfill({ status: 503, json: { error: { code: 'SERVICE_UNAVAILABLE' } } });
    });
    await page.addInitScript(language => localStorage.setItem('saucelab.language', language), lang);
    await page.goto('/');
    await expect(page.locator('.home-v2-shell')).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('lang', lang);
    await expect(page.locator('html')).toHaveAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr');
    for (const [width, height] of [[1198,669],[1672,941],[1440,900],[1920,1080],[390,844]]) {
      await page.setViewportSize({ width: width!, height: height! });
      await page.locator('img').evaluateAll(images => Promise.all(images.map(image => { if (!(image instanceof HTMLImageElement)) throw new Error('Expected image'); image.loading = 'eager'; return image.decode(); })));
      await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 500) { window.scrollTo(0,y); await new Promise(r => setTimeout(r,35)); } window.scrollTo(0,0); });
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await expect(page.locator('.v2-bottle')).toHaveCount(3);
      await expect(page.locator('.feature-art')).toHaveCount(3);
      if (width! > 760) {
        const stage = await page.locator('.hero-visual').boundingBox();
        const copy = await page.locator('.hero-copy').boundingBox();
        expect(stage!.x).toBeLessThan(copy!.x);
      }
      await page.screenshot({ path:`docs/screenshots/home-v2/after-${lang}-${width}.png`,fullPage:true });
      if (lang === 'ar' && width === 1198) await page.screenshot({path:'docs/screenshots/home-v2/reference-comparison-after.png'});
    }
    for (const [selector,href] of [['.hero-actions a:first-child','/products'],['.hero-actions a:last-child','/lab'],['.feature-ai','/lab?assistant=chat'],['.feature-experiments','/experiments'],['.home-turkey-copy a','/where-to-buy']]) await expect(page.locator(selector!)).toHaveAttribute('href',href!);
    await page.locator('.menu-toggle').click();
    await expect(page.locator('#mobile-navigation')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#mobile-navigation')).toHaveCount(0);
    await expect(page.locator('.menu-toggle')).toBeFocused();
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('lang',lang);
    await page.locator('.hero-actions a:first-child').click();
    await expect(page).toHaveURL('/products');
    await expect(page.locator('.home-v2-shell')).toHaveCount(0);
    await expect(page.locator('.site-footer')).toHaveCSS('background-color','rgb(12, 18, 14)');
    expect(errors).toEqual([]);
  });
}


test('Home V2 unavailable API, language controls and Lab navigation', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/api/**', route => route.fulfill({ status:503,json:{error:{code:'SERVICE_UNAVAILABLE'}} }));
  await page.goto('/');
  await expect(page.locator('.catalog-source-notice')).toBeVisible();
  await expect(page.locator('.catalog-source-notice')).toHaveCSS('background-color','rgb(243, 229, 204)');
  await page.setViewportSize({width:1440,height:900});
  await page.locator('.header-language button[lang=ar]').click();
  await expect(page.locator('html')).toHaveAttribute('dir','rtl');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang','ar');
  await page.locator('.hero-actions a:last-child').click();
  await expect(page.locator('.interactive-lab')).toBeVisible({timeout:30_000});
  await expect(page.locator('.home-v2-shell')).toHaveCount(0);
  expect(errors).toEqual([]);
});


for (const lang of ['en','ar','tr']) {
  test(`Home V2 ${lang}: signed-in account menu remains usable`, async ({page}) => {
    await page.setViewportSize({width:1198,height:669});
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.route('**/api/**',route => {
      const path=new URL(route.request().url()).pathname;
      if(path==='/api/products') return route.fulfill({json:{data:seedProducts,meta:{count:10,total:10,source:'mongodb'}}});
      if(path==='/api/auth/me') return route.fulfill({json:{data:{user:{id:'home-preview',name:'SauceLab',email:'preview@example.invalid',accountType:'personal',preferredLanguage:lang,restaurant:null,emailVerified:true,emailVerifiedAt:'2026-12-12T10:00:00.000Z'},csrfToken:'a'.repeat(43)}}});
      return route.fulfill({status:503,json:{error:{code:'SERVICE_UNAVAILABLE'}}});
    });
    await page.addInitScript(language=>localStorage.setItem('saucelab.language',language),lang);
    await page.goto('/');
    await page.locator('.account-toggle').click();
    await expect(page.locator('#account-dropdown')).toBeVisible();
    await expect(page.locator('#account-dropdown a[href="/profile"]')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#account-dropdown')).toHaveCount(0);
    await expect(page.locator('.account-toggle')).toBeFocused();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    await page.screenshot({path:`docs/screenshots/home-v2/account-${lang}-desktop.png`});
    await page.setViewportSize({width:390,height:844});
    await page.locator('.account-toggle').click();
    await expect(page.locator('#account-dropdown')).toBeVisible();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  });
}
