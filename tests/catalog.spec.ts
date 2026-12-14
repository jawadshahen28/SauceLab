import { test, expect } from '@playwright/test';
import { products } from '../client/src/features/products/catalog.js';
import { readLabSelection, productLabPath } from '../client/src/features/products/labSelection.js';

test('catalog identities, explicit unavailable data and Lab selection boundary', () => {
  expect(products.map((product) => product.id)).toEqual(['mexicano', 'barbecue', 'hot-chili', 'hot-ketchup', 'ketchup', 'amba', 'mustard', 'thousand-island', 'sweet-chili', 'mayonnaise']);
  expect(new Set(products.map((product) => product.slug)).size).toBe(10);
  for (const product of products) {
    expect(product.netWeightGrams).toBe(380);
    expect(product.verification.netWeight).toBe('packaging-verified');
    expect([product.ingredients, product.nutrition, product.allergens, product.sensoryProfile, product.price]).toEqual([null, null, null, null, null]);
    expect(readLabSelection(new URL(productLabPath(product), 'https://local.example').searchParams)).toEqual({ status: 'selected', product });
  }
  expect(readLabSelection(new URLSearchParams())).toEqual({ status: 'none' });
  for (const query of ['product=', 'product=unknown', 'product=hot-ketchup&product=ketchup', 'product=__proto__']) {
    expect(readLabSelection(new URLSearchParams(query))).toEqual({ status: 'invalid' });
  }
});

test('search, all category filters, combined queries, empty state and clearing', async ({ page }) => {
  await page.goto('/products');
  const cards = page.locator('.catalog-card');
  const search = page.getByRole('searchbox', { name: 'Search sauces' });
  const filters = page.getByRole('group', { name: 'Filter by category' });
  await expect(cards).toHaveCount(10);
  for (const [name, count] of [['Creamy Sauces', 2], ['Spicy Sauces', 3], ['Ketchup', 2], ['Barbecue', 1], ['Mustard', 1], ['Signature Sauces', 2], ['All Products', 10]] as const) {
    await filters.getByRole('button', { name, exact: true }).click();
    await expect(cards).toHaveCount(count);
    await expect(filters.getByRole('button', { name, exact: true })).toHaveAttribute('aria-pressed', 'true');
  }
  await search.fill('ketchup');
  await expect(cards.locator('h2')).toHaveText(['Hot Ketchup', 'Regular Ketchup']);
  await filters.getByRole('button', { name: 'Spicy Sauces' }).click();
  await expect(cards.locator('h2')).toHaveText(['Hot Ketchup']);
  await expect(page.locator('.catalog-result-count')).toHaveText('Products shown: 1');
  await filters.getByRole('button', { name: 'Creamy Sauces' }).click();
  await expect(cards).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'No sauces found.' })).toBeVisible();
  await page.getByRole('button', { name: 'Show all products', exact: true }).click();
  await expect(cards).toHaveCount(10);
  await expect(search).toHaveValue('');
  await expect(page).toHaveURL('/products');
  // Cross-language names, Turkish dotless-I and Arabic diacritics are normalized.
  for (const [query, expected] of [['Acı Ketçap', 'Hot Ketchup'], ['SARI HARDAL', 'Yellow Mustard'], ['ثاوزند آيلاند', 'Thousand Island Dressing'], ['كَاتشب حار', 'Hot Ketchup']] as const) {
    await search.fill(query);
    await expect(cards.locator('h2')).toHaveText([expected]);
  }
  await page.getByRole('button', { name: 'Clear filters', exact: true }).click();
  await search.fill('no-such-sauce');
  await expect(cards).toHaveCount(0);
  await expect(page.locator('.catalog-result-count')).toHaveText('Products shown: 0');
});

test('localized search and categories retain URL state while switching language', async ({ page }) => {
  await page.goto('/products?category=ketchup&q=hot');
  await expect(page.locator('.catalog-card h2')).toHaveText(['Hot Ketchup']);
  await page.getByRole('banner').getByRole('button', { name: 'Arabic', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.locator('.catalog-card h2')).toHaveText(['كاتشب حار']);
  await expect(page.getByRole('button', { name: 'كاتشب', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('searchbox').fill('كاتشب');
  await expect(page.locator('.catalog-card')).toHaveCount(2);
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  await expect(page.getByRole('searchbox')).toHaveValue('كاتشب');
  await page.getByRole('banner').getByRole('button', { name: 'التركية', exact: true }).click();
  await expect(page.locator('.catalog-card h2')).toHaveText(['Acı Ketçap', 'Klasik Ketçap']);
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await page.getByRole('button', { name: 'Filtreleri temizle', exact: true }).click();
  await page.getByRole('searchbox').fill('mayonez');
  await expect(page.locator('.catalog-card h2')).toHaveText(['Gerçek Mayonez']);
});

test('dedicated details, explicit unknowns, keyboard navigation and persistent Lab handoff', async ({ page }) => {
  await page.goto('/products?category=ketchup&q=hot');
  const details = page.getByRole('link', { name: 'View Details', exact: true });
  await details.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL('/products/hot-ketchup');
  await expect(page.locator('#main-content')).toBeFocused();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Hot Ketchup');
  await expect(page).toHaveTitle('Hot Ketchup · SauceLab');
  for (const text of ['Ingredient information has not been provided yet.', 'Nutritional information is not available.', 'Allergen information has not been verified.', 'Pricing information has not been provided.']) {
    await expect(page.getByText(text, { exact: true })).toBeVisible();
  }
  await expect(page.locator('.allergen-note')).toContainText('must not be interpreted as an allergen-free claim');
  await page.goBack();
  await expect(page).toHaveURL('/products?category=ketchup&q=hot');
  await expect(page.locator('.catalog-card')).toHaveCount(1);
  await page.getByRole('link', { name: 'Use Hot Ketchup in Lab', exact: true }).click();
  await expect(page).toHaveURL('/lab?product=hot-ketchup');
  await expect(page.locator('.selected-product-panel h2')).toHaveText('Hot Ketchup');
  await expect(page.getByRole('button',{name:'Add to Bowl',exact:true})).toBeVisible();
  await expect(page.getByTestId('mixture-total')).toHaveText('0g');
  await page.reload();
  await expect(page.locator('.selected-product-panel h2')).toHaveText('Hot Ketchup');
  await page.getByRole('banner').getByRole('button', { name: 'Turkish', exact: true }).click();
  await expect(page.locator('.selected-product-panel h2')).toHaveText('Acı Ketçap');
  await expect(page).toHaveURL('/lab?product=hot-ketchup');
  await page.getByRole('navigation', {name:'Ana gezinme',exact:true}).getByRole('link',{name:'Ürünler',exact:true}).click();
  await expect(page).toHaveURL('/products');
  await page.goto('/products/ketchup');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Klasik Ketçap');
  await page.getByRole('link', { name: 'Laboratuvarda Kullan', exact: true }).click();
  await expect(page).toHaveURL('/lab?product=ketchup');
  await expect(page.locator('.selected-product-panel h2')).toHaveText('Klasik Ketçap');
});

test('invalid product links and ambiguous Lab selections are handled honestly', async ({ page }) => {
  await page.goto('/products/not-a-sauce');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('This product isn’t in the collection.');
  await page.getByRole('link', { name: 'Explore All Products', exact: true }).click();
  await expect(page.locator('.catalog-card')).toHaveCount(10);
  for (const query of ['product=unknown', 'product=hot-ketchup&product=ketchup']) {
    await page.goto('/lab?' + query);
    await expect(page.getByRole('alert')).toContainText('does not contain a recognized product');
    await expect(page.locator('.selected-product-panel')).toHaveCount(0);
  }
  await page.getByRole('link', { name: 'Clear selection', exact: true }).click();
  await expect(page).toHaveURL('/lab');
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('About sections, real collection, current/planned distinction and all final CTAs', async ({ page }) => {
  await page.goto('/about-progress');
  await expect(page).toHaveTitle('About Progress · SauceLab');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Progress Sauces. New Possibilities.');
  await expect(page.locator('.about-bottle-grid > a')).toHaveCount(10);
  await expect(page.locator('.capability-status.available')).toHaveText('Available now');
  await expect(page.locator('.capability-status:not(.available)')).toHaveCount(5);
  await expect(page.locator('.about-company')).toContainText('Verified company history, manufacturing details and certifications have not been supplied.');
  await expect(page.locator('.about-company')).toContainText('Public use requires approval.');
  for (const [name, url] of [['Explore Progress Products', '/products'], ['Discover SauceLab', '/'], ['Visit the Interactive Lab', '/lab']] as const) {
    await page.locator('.about-cta-actions').getByRole('link', { name, exact: true }).click();
    await expect(page).toHaveURL(url);
    await page.goto('/about-progress');
  }
});

for (const language of ['en', 'ar', 'tr']) {
  test('Products, About, details and selected Lab layouts in ' + language, async ({ page }) => {
    test.setTimeout(120_000);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.addInitScript((selected) => localStorage.setItem('saucelab.language', selected), language);
    for (const [path, label] of [['/products', 'products'], ['/about-progress', 'about'], ['/products/thousand-island', 'details'], ['/lab?product=thousand-island', 'lab']] as const) {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      if (label === 'products') {
        const headlines: Record<string, string> = { en: 'Explore Progress Sauces', ar: 'استكشف صلصات Progress', tr: 'Progress Soslarını Keşfedin' };
        await expect(page.getByRole('heading', { level: 1 })).toHaveText(headlines[language]!);
      }
      await page.locator('img').evaluateAll(async (images) => {
        await Promise.all(images.map(async (img) => {
          if (!(img instanceof HTMLImageElement)) throw new Error('Expected image element');
          img.loading = 'eager'; await img.decode();
        }));
      });
      for (const width of [1440, 768, 390, 320]) {
        await page.setViewportSize({ width, height: width < 600 ? 844 : 1000 });
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), path + ' overflow at ' + width).toBe(true);
        await expect(page.locator('html')).toHaveAttribute('lang', language);
        await expect(page.locator('html')).toHaveAttribute('dir', language === 'ar' ? 'rtl' : 'ltr');
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        if ((label === 'products' || label === 'about') && (width === 1440 || width === 390)) {
          await page.screenshot({ path: 'test-results/' + label + '-' + language + '-' + width + '.png', fullPage: true, animations: 'disabled' });
        }
      }
    }
    expect(errors).toEqual([]);
  });
}
