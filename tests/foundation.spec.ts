import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { seedProducts } from '@saucelab/shared';

test('API contract, proxy, security headers and error responses', async ({ request }) => {
  const response = await request.get('/api/health');
  expect(response.status()).toBe(200);
  expect(await response.json()).toEqual({ status: 'ok', service: 'SauceLab API' });
  expect(response.headers()['x-content-type-options']).toBe('nosniff');
  expect(response.headers()['x-powered-by']).toBeUndefined();
  const missing = await request.get('/api/missing');
  expect(missing.status()).toBe(404);
  expect((await missing.json()).error.code).toBe('NOT_FOUND');
  const malformed = await request.post('/api/health', { data: '{', headers: { 'Content-Type': 'application/json' } });
  expect(malformed.status()).toBe(400);
  expect((await malformed.json()).error.code).toBe('INVALID_JSON');
  const allowed = await request.get('http://localhost:5000/api/health', { headers: { Origin: 'http://localhost:5173' } });
  expect(allowed.headers()['access-control-allow-origin']).toBe('http://localhost:5173');
  const denied = await request.get('http://localhost:5000/api/health', { headers: { Origin: 'https://untrusted.example' } });
  expect(denied.status()).toBe(403);
});

test('home, clean public layout, persistent languages and document direction', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Mix. Predict. Innovate.');
  await expect(page.locator('.connection-details')).toHaveCount(0);
  const header = page.getByRole('banner');
  await header.getByRole('button', { name: 'Arabic', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('امزج. توقّع. ابتكر.');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await header.getByRole('button', { name: 'التركية', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Karıştır. Öngör. Yenilik yarat.');
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'tr');
  await expect(page).toHaveTitle('SauceLab · Karıştır. Öngör. Yenilik yarat.');
  await header.getByRole('button', { name: 'İngilizce', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Mix. Predict. Innovate.');
});

test('homepage correction displays supplied transparent compositions at requested viewport sizes', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('.catalog-source-notice')).toHaveCount(0);
  await expect(page.locator('.home-hero-bowl')).toHaveCount(0);
  for (const [selector, name] of [['.home-hero-bottles', 'home-hero-bottles'], ['.home-promo-bottles', 'home-promo-bottles']]) {
    await expect(page.locator(selector!)).toHaveAttribute('src', '/assets/home/' + name + '.webp');
  }
  await page.locator('img').evaluateAll(async images => {
    await Promise.all(images.map(async image => { if (!(image instanceof HTMLImageElement)) throw new Error('Expected image'); image.loading = 'eager'; await image.decode(); }));
  });
  await expect(page.locator('.home-page .hero-tomatoes, .home-page .hero-red-chilies, .home-page .hero-peppercorns, .home-page .hero-bottle, #collection')).toHaveCount(0);
  await expect(page.locator('.home-turkey-promo > img')).toHaveAttribute('src', '/assets/home/istanbul-sunset.webp');
  expect(await page.locator('.home-first-screen').evaluate(element => getComputedStyle(element, '::before').backgroundImage)).toContain('/assets/home/cinematic-kitchen.webp');
  await expect(page.getByRole('link', { name: 'Start Exploring', exact: true })).toHaveAttribute('href', '/products');
  await expect(page.getByRole('link', { name: 'Open Interactive Lab', exact: true })).toHaveAttribute('href', '/lab');
  await expect(page.locator('.feature-card')).toHaveCount(3);
  await expect(page.locator('.home-promo-bottles')).toHaveCSS('object-fit', 'contain');
  await expect(page.locator('.hero-visual')).toHaveCSS('opacity', '1');
  for (const [width, height] of [[1440, 810], [1366, 768], [1920, 1080], [390, 844]] as const) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    if (width > 800) {
      const promo = await page.locator('.home-promo-grid').boundingBox();
      // The approved larger bottles need more vertical space to remain uncropped.
      expect(promo && promo.y < height, width + ' promo starts in first viewport').toBe(true);
    }
    const dimensions = await page.locator('.home-hero-bottles, .home-hero-bowl').evaluateAll(images => images.map(image => {
      const bounds = image.getBoundingClientRect();
      return { width: bounds.width, height: bounds.height, naturalWidth: (image as HTMLImageElement).naturalWidth, naturalHeight: (image as HTMLImageElement).naturalHeight };
    }));
    for (const image of dimensions) expect(image.width / image.height).toBeCloseTo(image.naturalWidth / image.naturalHeight, 2);
    // Read both bounds in the same browser frame during responsive reflow.
    await expect.poll(() => page.locator('.home-product-promo').evaluate((panel) => {
      const image = panel.querySelector('.home-promo-bottles');
      if (!image) return false;
      const container = panel.getBoundingClientRect();
      const artwork = image.getBoundingClientRect();
      return artwork.x >= container.x && artwork.y >= container.y && artwork.right <= container.right && artwork.bottom <= container.bottom;
    })).toBe(true);
    await page.screenshot({ path: 'test-results/home-correction-' + width + 'x' + height + '.png', animations: 'disabled' });
    if (width === 390) {
      const content = await page.locator('.home-first-screen').boundingBox();
      if (!content) throw new Error('Missing Home content');
      await page.setViewportSize({ width, height: Math.ceil(content.y + content.height) });
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({ path: 'test-results/home-correction-mobile-content.png', animations: 'disabled' });
      await page.setViewportSize({ width, height });
    }
  }
});

test('offline and invalid product responses recover without losing language controls', async ({ page }) => {
  await page.route('**/api/products', (route) => route.abort('connectionrefused'));
  await page.goto('/');
  await expect(page.locator('.source-fallback')).toContainText('Offline catalog preview');
  await page.getByRole('banner').getByRole('button', { name: 'Turkish', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'tr');
  await page.unroute('**/api/products');
  await page.route('**/api/products', (route) => route.fulfill({ json: { invalid: true } }));
  await page.locator('.source-fallback button').click();
  await expect(page.locator('.source-fallback')).toBeVisible();
  await page.unroute('**/api/products');
  // A deterministic recovery fixture also works without Atlas credentials and
  // cannot be affected by another suite consuming the live API's rate budget.
  await page.route('**/api/products',(route)=>route.fulfill({json:{data:seedProducts,meta:{count:10,total:10,source:'mongodb'}}}));
  await page.locator('.source-fallback button').click();
  await expect(page.locator('.catalog-source-notice')).toHaveCount(0);
});

test('mobile menu keyboard controls, Arabic navigation and unknown-route recovery', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/');
  const header = page.getByRole('banner');
  await header.getByRole('button', { name: 'Open menu' }).click();
  await expect(page.getByRole('navigation', { name: 'Mobile navigation' }).getByRole('link', { name: 'Home', exact: true })).toBeFocused();
  await page.getByRole('navigation', { name: 'Mobile navigation' }).getByRole('button', { name: 'Arabic', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await page.keyboard.press('Escape');
  await expect(header.getByRole('button', { name: 'فتح القائمة' })).toBeFocused();
  await header.getByRole('button', { name: 'فتح القائمة' }).click();
  const menu = page.getByRole('navigation', { name: 'قائمة الهاتف' });
  await menu.getByRole('button', { name: 'التركية', exact: true }).focus();
  await page.keyboard.press('Tab');
  await expect(header.getByRole('button', { name: 'إغلاق القائمة', expanded: true })).toBeFocused();
  await menu.getByRole('link', { name: 'المنتجات', exact: true }).click();
  await expect(page).toHaveURL('/products');
  await expect(page.locator('#catalog-title')).toBeVisible();
  await expect(page.locator('.catalog-card')).toHaveCount(10);
  await expect(header.getByRole('button', { name: 'فتح القائمة' })).toHaveAttribute('aria-expanded', 'false');
  await page.goto('/missing');
  await page.getByRole('link', { name: 'العودة إلى الرئيسية' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('امزج. توقّع. ابتكر.');
});

test('all desktop navigation, hero CTAs, feature links and ten product destinations work', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('/');
  const nav = page.getByRole('navigation', { name: 'Main navigation', exact: true });
  for (const [name, route] of [
    ['Products', '/products'], ['Interactive Lab', '/lab'],
    ['Real Experiments', '/experiments'], ['My Lab', '/my-lab']
  ] as const) {
    await nav.getByRole('link', { name, exact: true }).click();
    if (route === '/my-lab') {
      await expect(page).toHaveURL('/my-lab');
      await expect(page.getByText('Sign in to save private recipes. Your current Lab draft stays on this device.')).toBeVisible();
      await expect(page.getByRole('link', { name: 'Sign In' }).last()).toHaveAttribute('href', '/login?returnTo=/my-lab');
      continue;
    }
    await expect(page).toHaveURL(route!);
    if (route === '/products') await expect(page.locator('.catalog-card')).toHaveCount(10);
    else if (route === '/lab') await expect(page.locator('.mixing-bowl')).toBeVisible();
    else await expect(page.locator('.sx-exp')).toBeVisible();
    await expect(nav.getByRole('link', { name, exact: true })).toHaveAttribute('aria-current', 'page');
  }
  await page.getByRole('banner').getByRole('link', { name: 'Sign In' }).click();
  await expect(page).toHaveURL('/login');
  await page.getByRole('navigation', { name: 'Footer navigation' }).getByRole('link', { name: 'About Progress' }).click();
  await expect(page).toHaveURL('/about-progress');
  await page.goto('/');
  await page.getByRole('link', { name: 'Start Exploring', exact: true }).click();
  await expect(page).toHaveURL('/products');
  await page.goto('/');
  await page.getByRole('link', { name: 'Open Interactive Lab', exact: true }).click();
  await expect(page).toHaveURL('/lab');
  await page.goto('/');
  await page.getByRole('link', { name: 'Explore Progress Products', exact: true }).click();
  await expect(page).toHaveURL('/products');
  for (const route of ['/lab', '/lab?assistant=chat', '/experiments']) {
    await page.goto('/');
    await page.locator('.feature-card[href="' + route + '"]').click();
    await expect(page).toHaveURL(route);
  }
  await page.goto('/');
  await page.getByRole('link', { name: 'Explore Progress Products', exact: true }).click();
  await expect(page.locator('.catalog-card')).toHaveCount(10);
  const names = await page.locator('.catalog-card h2').allTextContents();
  expect(names).toHaveLength(10);
  for (let index = 0; index < names.length; index++) {
    await page.locator('.catalog-card').nth(index).getByRole('link', { name: 'View Details', exact: true }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(names[index]!);
    await expect(page.getByRole('heading', { name: 'Product overview', exact: true })).toBeVisible();
    await page.getByRole('banner').getByRole('navigation').getByRole('link', { name: 'Products', exact: true }).click();
  }
  await page.goto('/');
  await page.getByRole('link', { name: 'Enter the Interactive Lab', exact: true }).click();
  await expect(page).toHaveURL('/lab');
});

for (const language of ['en', 'ar', 'tr']) {
  test('complete images and responsive ' + language + ' layouts at desktop, laptop, tablet and mobile sizes', async ({ page }) => {
    test.setTimeout(90_000);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.addInitScript((selected) => localStorage.setItem('saucelab.language', selected), language);
    await page.goto('/');
    await page.locator('img').evaluateAll(async (images) => {
      await Promise.all(images.map(async (img) => {
        if (!(img instanceof HTMLImageElement)) throw new Error('Expected image element');
        img.loading = 'eager'; await img.decode();
      }));
    });
    await expect(page.locator('#collection')).toHaveCount(0);
    await expect(page.locator('.home-promo-bottles')).toHaveCount(1);
    const dimensions = await page.locator('img').evaluateAll((images) => images.map((img) => {
      if (!(img instanceof HTMLImageElement)) throw new Error('Expected image element');
      return { width: img.naturalWidth, height: img.naturalHeight };
    }));
    expect(dimensions.every((image) => image.width > 0 && image.height > 0)).toBe(true);
    await expect(page.locator('.progress-logo').first()).toHaveAttribute('src', '/assets/logos/progress-logo.png');
    for (const width of [1440, 1280, 768, 390, 320]) {
      await page.setViewportSize({ width, height: width < 600 ? 844 : 1000 });
      await page.evaluate(() => window.scrollTo(0, 0));
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), { message: language + ' overflow at ' + width }).toBe(true);
      const h1 = page.getByRole('heading', { level: 1 });
      await expect(h1).toBeVisible();
      const box = await h1.boundingBox();
      expect(box && box.x >= 0 && box.x + box.width <= width).toBeTruthy();
      await expect(page.locator('html')).toHaveAttribute('lang', language);
      await expect(page.locator('html')).toHaveAttribute('dir', language === 'ar' ? 'rtl' : 'ltr');
      if ([1440, 768, 390].includes(width)) {
        await page.screenshot({ path: 'test-results/home-' + language + '-' + width + '.png', fullPage: true, animations: 'disabled' });
      }
    }
    expect(errors).toEqual([]);
  });
}

test('all translation resources have identical complete key sets', () => {
  function keys(value: unknown, prefix = ''): string[] {
    if (typeof value !== 'object' || value === null) return [prefix];
    return Object.entries(value).flatMap(([key, child]) => keys(child, prefix ? prefix + '.' + key : key)).sort();
  }
  const read = (language: string) => JSON.parse(readFileSync('client/src/locales/' + language + '/translation.json', 'utf8')) as unknown;
  expect(keys(read('ar'))).toEqual(keys(read('en')));
  expect(keys(read('tr'))).toEqual(keys(read('en')));
  for (const language of ['en', 'ar', 'tr']) {
    const content = readFileSync('client/src/locales/' + language + '/translation.json', 'utf8');
    expect(content).not.toMatch(/\?{2,}|\uFFFD/);
  }
});
