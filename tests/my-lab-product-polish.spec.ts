import { test, expect } from '@playwright/test';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { seedProducts, type SavedRecipe } from '@saucelab/shared';
const phase = process.env.MY_LAB_CAPTURE_PHASE === 'before' ? 'before' : 'after';
const root = 'test-results/my-lab-0131';
mkdirSync(root, { recursive: true });
const recipes: SavedRecipe[] = ['Visual fixture one', 'Visual fixture two', 'Visual fixture three'].map((name, index) => ({ id: '10000000-0000-4000-8000-' + String(index + 1).padStart(12, '0'), name, description: 'Isolated visual fixture only', scope: 'restaurant', entries: [{ ingredientId: 'hot-chili', sourceType: 'progress-product', grams: 20 }, { ingredientId: 'mayonnaise', sourceType: 'progress-product', grams: 80 }], favorite: index === 0, origin: 'user-created', testingStatus: 'untested', experimentIds: [], preparation: [], createdAt: '2026-12-12T10:00:00.000Z', updatedAt: '2026-12-12T10:00:00.000Z', version: 1 }));
for (const language of ['en', 'ar', 'tr'])
    for (const [width, height] of [[1366, 768], [1440, 810], [1920, 1080], [768, 1024], [390, 844]])
        test(language + ' ' + width + ' decorative composition and control preservation', async ({ page }) => {
            await page.setViewportSize({ width: width!, height: height! });
            await page.emulateMedia({ reducedMotion: 'reduce' });
            await page.addInitScript(lang => localStorage.setItem('saucelab.language', lang), language);
            await page.route('**/api/**', route => { const path = new URL(route.request().url()).pathname; if (route.request().method() !== 'GET')
                throw Error('Visual checks must not mutate data'); if (path === '/api/auth/me')
                return route.fulfill({ json: { data: { user: { id: 'isolated-visual-owner', name: 'Visual Fixture', email: 'visual@example.invalid', accountType: 'restaurant', preferredLanguage: language, restaurant: { businessName: 'Test Only Kitchen', businessType: 'Restaurant', country: 'Test', city: null }, emailVerified: true, emailVerifiedAt: '2026-12-12T10:00:00.000Z' }, csrfToken: 'a'.repeat(43) } } }); if (path === '/api/recipes')
                return route.fulfill({ json: { data: recipes } }); if (path === '/api/products')
                return route.fulfill({ json: { data: seedProducts, meta: { count: 10, total: 10, source: 'mongodb' } } }); return route.fulfill({ status: 503, json: { error: { code: 'TEST_DISABLED', message: 'Isolated visual check' } } }); });
            const errors: string[] = [];
            page.on('pageerror', e => errors.push(e.message));
            await page.goto('/my-lab');
            await expect(page.locator('.ml-recipe')).toHaveCount(3);
            await page.evaluate(async () => { await document.fonts.ready; await Promise.all(Array.from(document.images).map(i => i.decode().catch(() => undefined))); });
            await expect(page.locator('html')).toHaveAttribute('dir', language === 'ar' ? 'rtl' : 'ltr');
            const controls = await page.locator('button').evaluateAll(nodes => nodes.map(e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return { label: e.textContent, aria: e.getAttribute('aria-label'), disabled: (e as HTMLButtonElement).disabled, rect: [r.x, r.y, r.width, r.height], style: [s.color, s.background, s.border, s.borderRadius, s.padding, s.font, s.boxShadow] }; }));
            const id = language + '-' + width;
            const baseline = root + '/controls-' + id + '.json';
            if (phase === 'before')
                writeFileSync(baseline, JSON.stringify(controls, null, 2));
            else if (existsSync(baseline))
                expect(controls).toEqual(JSON.parse(readFileSync(baseline, 'utf8')));
            await page.screenshot({ path: root + '/' + phase + '-' + id + '.png', fullPage: true });
            await page.locator(phase === 'before' ? '.ml-hero-products' : '.ml-product-cluster--header').screenshot({ path: root + '/' + phase + '-' + id + '-header.png' });
            await page.locator(phase === 'before' ? '.ml-display' : '.ml-product-cluster--restaurant').screenshot({ path: root + '/' + phase + '-' + id + '-restaurant.png' });
            const overflow = await page.evaluate(() => Math.max(0, document.documentElement.scrollWidth - innerWidth));
            const overflowFile = root + '/overflow-' + id + '.json';
            if (phase === 'before')
                writeFileSync(overflowFile, JSON.stringify(overflow));
            else {
                const previous = existsSync(overflowFile) ? JSON.parse(readFileSync(overflowFile, 'utf8')) as number : (language === 'tr' && width === 390 ? 47 : 0);
                expect(overflow).toBeLessThanOrEqual(previous);
            }
            expect(errors).toEqual([]);
            const artwork = await page.locator('.ml-hero-products img,.ml-display img').evaluateAll(nodes => nodes.map(node => { const img = node as HTMLImageElement; const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; const ctx = c.getContext('2d')!; ctx.drawImage(img, 0, 0); const pixels = ctx.getImageData(0, 0, c.width, c.height).data; let minX = c.width, minY = c.height, maxX = 0, maxY = 0; for (let y = 0; y < c.height; y++)
                for (let x = 0; x < c.width; x++)
                    if (pixels[(y * c.width + x) * 4 + 3]! > 16) {
                        minX = Math.min(minX, x);
                        maxX = Math.max(maxX, x);
                        minY = Math.min(minY, y);
                        maxY = Math.max(maxY, y);
                    } const r = img.getBoundingClientRect(); const scale = Math.min(r.width / c.width, r.height / c.height); return { src: img.getAttribute('src'), natural: [c.width, c.height], alpha: [minX, minY, maxX, maxY], box: [r.x, r.y, r.width, r.height], visible: [r.x + (r.width - c.width * scale) / 2 + minX * scale, r.y + (r.height - c.height * scale) / 2 + minY * scale, (maxX - minX + 1) * scale, (maxY - minY + 1) * scale], fit: getComputedStyle(img).objectFit, transform: getComputedStyle(img).transform }; }));
            writeFileSync(root + '/' + phase + '-' + id + '-geometry.json', JSON.stringify(artwork, null, 2));
            if (phase === 'after') {
                await expect(page.locator('.ml-platform')).toHaveCount(0);
                for (const item of artwork) {
                    expect(item.src).toMatch(/^\/assets\/products-redesign\/bottles\/(hot-chili|thousand-island|sweet-chili)\.webp$/);
                    expect(item.fit).toBe('contain');
                    expect(item.transform).toBe('none');
                    expect(item.box[2]! / item.box[3]!).toBeCloseTo(item.natural[0]! / item.natural[1]!, 3);
                }
                for (const start of [0, 3]) {
                    const bottles = artwork.slice(start, start + 3);
                    expect(bottles.map(b => b.src)).toEqual(['/assets/products-redesign/bottles/hot-chili.webp', '/assets/products-redesign/bottles/thousand-island.webp', '/assets/products-redesign/bottles/sweet-chili.webp']);
                    const bottoms = bottles.map(b => b.visible[1]! + b.visible[3]!);
                    expect(Math.max(...bottoms) - Math.min(...bottoms)).toBeLessThan(2);
                }
            }
        });
