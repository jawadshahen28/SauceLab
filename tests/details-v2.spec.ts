import { expect, test, type Page } from '@playwright/test';
import { seedProducts } from '@saucelab/shared';

const catalog = { data: seedProducts, meta: { source: 'mongodb', count: 10, total: 10 } };
const output = 'docs/screenshots/details-v2-004-1';
const sizes = [[1920,1080], [1440,900], [1366,768], [390,844]] as const;

async function setup(page: Page, language: string) {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(lang => { if (!localStorage.getItem('saucelab.language')) localStorage.setItem('saucelab.language', lang); }, language);
  await page.route('**/api/products', route => route.fulfill({ json: catalog }));
  await page.route('**/api/auth/me', route => route.fulfill({ json: { data: {
    user: {
      id: 'details-preview', name: 'SauceLab', email: 'preview@example.invalid', accountType: 'personal',
      preferredLanguage: language, restaurant: null, emailVerified: true, emailVerifiedAt: '2026-12-12T10:00:00.000Z',
    },
    csrfToken: 'a'.repeat(43),
  } } }));
  return errors;
}

async function rendered(page: Page) {
  await expect(page.locator('.pd-bottle img')).toBeVisible();
  await expect(page.locator('.catalog-source-notice')).toHaveCount(0);
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map(image => { image.loading = 'eager'; return image.decode(); }));
  });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
}

async function checkPresentation(page: Page, width: number) {
  await rendered(page);
  const layout = await page.evaluate(() => {
    const bounds = (selector: string) => document.querySelector(selector)!.getBoundingClientRect();
    const hero = bounds('.pdv-hero');
    const copy = bounds('.pdv-copy');
    const scene = bounds('.pdv-scene');
    const stone = bounds('.pdv-stone');
    const bottle = bounds('.pd-bottle img');
    const tabBar = bounds('.pdv-tabs');
    const center = (rect: DOMRect) => rect.x + rect.width / 2;
    return {
      heroWidth: hero.width,
      centerOffset: Math.abs(center(hero) - innerWidth / 2),
      copyShare: copy.width / hero.width,
      bottleOffset: Math.abs(center(bottle) - center(scene)),
      stoneOffset: Math.abs(center(stone) - center(scene)),
      textGap: innerWidth > 700 ? stone.left - copy.right : copy.top - stone.bottom,
      tabGap: tabBar.top - Math.max(stone.bottom, copy.bottom),
    };
  });
  expect(layout.heroWidth).toBeLessThanOrEqual(1440);
  expect(layout.centerOffset).toBeLessThan(1);
  expect(layout.copyShare).toBeCloseTo(width > 700 ? 0.55 : 1, 2);
  expect(layout.bottleOffset).toBeLessThan(1);
  expect(layout.stoneOffset).toBeLessThan(1);
  expect(layout.textGap).toBeGreaterThan(0);
  expect(layout.tabGap).toBeGreaterThanOrEqual(0);
}

for (const lang of ['ar', 'en', 'tr']) {
  test(`Details V2 in ${lang} supports the bottle-only layout, keyboard tabs and related navigation`, async ({ page }) => {
    test.setTimeout(100_000);
    const errors = await setup(page, lang);
    await page.goto('/products/hot-chili');
    const tabs = page.getByRole('tab');
    await expect(page.locator('.account-toggle')).toBeVisible();
    await expect(tabs).toHaveCount(4);
    for (const [width, height] of [...sizes, [768,1024], [320,780]] as const) {
      await page.setViewportSize({width, height});
      await checkPresentation(page, width);
      await page.screenshot({ path: `${output}/signed-${lang}-${width}.png`, fullPage: width < 1000, animations: 'disabled' });
    }
    await page.setViewportSize({width:1112, height:625});
    await tabs.first().press(lang === 'ar' ? 'ArrowLeft' : 'ArrowRight');
    await expect(tabs.nth(1)).toBeFocused();
    await expect(page.locator('.pd-ingredients')).toBeVisible();
    await page.keyboard.press('End');
    await expect(page.locator('.pd-usage')).toBeVisible();
    await page.keyboard.press('Home');
    await expect(tabs.first()).toBeFocused();
    await page.keyboard.press(lang === 'ar' ? 'ArrowRight' : 'ArrowLeft');
    await expect(tabs.last()).toBeFocused();
    const links = page.locator('.pdv-row a');
    const first = await links.first().getAttribute('href');
    await page.locator('.pdv-carousel button').last().click();
    await expect(links.first()).not.toHaveAttribute('href', first!);
    await page.locator('.pdv-carousel button').first().click();
    await expect(links.first()).toHaveAttribute('href', first!);
    await links.first().click();
    await expect(page).toHaveURL(first!);
    await expect(tabs.first()).toHaveAttribute('aria-selected','true');
    await rendered(page);
    await page.locator('.pdv-related header a').click();
    await expect(page.locator('.catalog-card')).toHaveCount(10);
    expect(errors).toEqual([]);
  });
}

test('All ten details show only the original bottle on stone and preserve related catalog images', async ({page}) => {
  test.setTimeout(180_000);
  const errors = await setup(page, 'en');
  await page.goto('/products');
  await expect(page.locator('.catalog-card-image')).toHaveCount(10);
  const sources = await page.locator('.catalog-card-image').evaluateAll(cards =>
    Object.fromEntries(cards.map(card => [card.getAttribute('href'), card.querySelector('img')!.src])));
  for (const product of seedProducts) {
    const path = '/products/' + product.slug;
    await page.goto(path);
    await rendered(page);
    const hero = page.locator('.pd-bottle img');
    await expect(hero).toHaveJSProperty('src', sources[path]);
    const art = await hero.evaluate(image => {
      const style = getComputedStyle(image);
      return [style.objectFit, style.transform];
    });
    expect(art).toEqual(['contain','none']);
    await expect(page.locator('.pdv-stone')).toBeVisible();
    await expect(page.locator('.pdv-hero img')).toHaveCount(1);
    await expect(page.locator('.pdv-hero button, .pdv-rail, .pdv-food, .pdv-foodshot, .pdv-panel img, .pdv-panel [role=img]')).toHaveCount(0);
    await expect(page.locator('.pdv-about > *')).toHaveCount(2);
    const sprite = await page.locator('.pdv-stone').evaluate(el => {
      const style = getComputedStyle(el);
      return [style.backgroundPosition, style.backgroundSize];
    });
    expect(sprite).toEqual(['100% 21.25%', '200% 500%']);
    const visibleFraction = await page.locator('.pd-bottle img').evaluate(el => {
      const image = el as HTMLImageElement;
      const canvas = document.createElement('canvas');
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      const context = canvas.getContext('2d')!;
      context.drawImage(image, 0, 0);
      const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
      let top = canvas.height;
      let bottom = 0;
      for (let i = 3; i < pixels.length; i += 4) {
        if (pixels[i]! <= 150) continue;
        const y = Math.floor(i / (4 * canvas.width));
        top = Math.min(top, y);
        bottom = y;
      }
      return (bottom - top + 1) / canvas.height;
    });
    for (const [width,height] of sizes) {
      await page.setViewportSize({width,height});
      await checkPresentation(page, width);
      if (width >= 1366) {
        const visibleHeight = (await hero.boundingBox())!.height * visibleFraction;
        expect(visibleHeight).toBeGreaterThanOrEqual(400);
        expect(visibleHeight).toBeLessThanOrEqual(470);
      }
      await page.screenshot({path: `${output}/${product.id}-${width}.png`, animations: 'disabled'});
    }
    const cards = page.locator('.pdv-row a');
    await expect(cards).toHaveCount(4);
    for (const link of await cards.all()) {
      const href = (await link.getAttribute('href'))!;
      expect(href).not.toBe(path);
      await expect(link.locator('img')).toHaveJSProperty('src', sources[href]);
    }
  }
  expect(errors).toEqual([]);
});

test('Details V2 recovers from unavailable catalog and keeps the selected language', async ({page}) => {
  await setup(page, 'en');
  await page.route('**/api/products', route => route.fulfill({ status:503, json:{error:{code:'SERVICE_UNAVAILABLE'}} }));
  await page.goto('/products/amba');
  await expect(page.locator('.source-fallback')).toBeVisible();
  await expect(page.locator('#product-detail-title')).toHaveText('Amba Sauce');
  await page.unroute('**/api/products');
  await page.route('**/api/products', route => route.fulfill({json:catalog}));
  await page.locator('.catalog-source-notice button').click();
  await rendered(page);
  await page.locator('.header-language button').filter({hasText:'AR'}).click();
  await expect(page.locator('html')).toHaveAttribute('dir','rtl');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang','ar');
  await expect(page.locator('.pdv')).toHaveAttribute('dir','rtl');
  await expect(page.locator('#product-detail-title')).toHaveText('صلصة عمبة');
});
