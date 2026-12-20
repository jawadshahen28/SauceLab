import { test, expect } from '@playwright/test';
import { seedProducts } from '@saucelab/shared';
import { writeFileSync, mkdirSync } from 'node:fs';

for (const lang of ['en', 'ar', 'tr']) {
  test(`Hero bottles ${lang}: authentic images, aligned bottoms and responsive containment`, async ({ page }) => {
    test.setTimeout(90_000);
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.route('**/api/**', route => new URL(route.request().url()).pathname === '/api/products'
      ? route.fulfill({ json: { data: seedProducts, meta: { count: 10, total: 10, source: 'mongodb' } } })
      : route.fulfill({ status: 503, json: { error: { code: 'SERVICE_UNAVAILABLE' } } }));
    await page.addInitScript(language => localStorage.setItem('saucelab.language', language), lang);
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('lang', lang);
    await expect(page.locator('html')).toHaveAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr');
    await expect(page.locator('.home-hero-composition img')).toHaveCount(3);
    await expect(page.locator('.v2-pedestal,.v2-tomato,.v2-sauce')).toHaveCount(0);
    const metrics: Record<string, unknown> = {};
    mkdirSync('docs/screenshots/home-hero-refinement', { recursive: true });
    for (const [width, height] of [[1920,1080],[1440,900],[1366,768],[390,844]]) {
      await page.setViewportSize({ width: width!, height: height! });
      await page.locator('img').evaluateAll(images => Promise.all(images.map(image => {
        if (!(image instanceof HTMLImageElement)) throw new Error('Expected image');
        return image.decode();
      })));
      const bottles = await page.locator('.home-v2-bottles img').evaluateAll(images => images.map(image => {
        if (!(image instanceof HTMLImageElement)) throw new Error('Expected image');
        const canvas = document.createElement('canvas');
        canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
        const context = canvas.getContext('2d')!;
        context.drawImage(image,0,0);
        const pixels = context.getImageData(0,0,canvas.width,canvas.height).data;
        let x0 = canvas.width, y0 = canvas.height, x1 = 0, y1 = 0;
        let transparent = 0;
        for (let y = 0; y < canvas.height; y++) for (let x = 0; x < canvas.width; x++) {
          const alpha = pixels[(y * canvas.width + x) * 4 + 3]!;
          if (alpha === 0) transparent++;
          if (alpha > 20) { x0 = Math.min(x0,x); x1 = Math.max(x1,x); y0 = Math.min(y0,y); y1 = Math.max(y1,y); }
        }
        const r = image.getBoundingClientRect();
        return { src: new URL(image.src).pathname, transparent,
          x: r.x + x0 / canvas.width * r.width, right: r.x + (x1+1) / canvas.width * r.width,
          top: r.y + y0 / canvas.height * r.height, bottom: r.y + (y1+1) / canvas.height * r.height,
          height: (y1-y0+1) / canvas.height * r.height };
      }));
      expect(bottles.map(b => b.src)).toEqual(['hot-chili','thousand-island','sweet-chili'].map(n => `/assets/products-redesign/bottles/${n}.webp`));
      const [hot, island, sweet] = bottles;
      expect(hot!.right).toBeLessThan(island!.x);
      expect(island!.right).toBeLessThan(sweet!.x);
      expect(island!.height).toBeGreaterThan(hot!.height);
      expect(island!.height).toBeGreaterThan(sweet!.height);
      expect(Math.max(...bottles.map(b => b.bottom)) - Math.min(...bottles.map(b => b.bottom))).toBeLessThan(1);
      const stage = (await page.locator('.hero-visual').boundingBox())!;
      for (const bottle of bottles) {
        expect(bottle.transparent).toBeGreaterThan(1000);
        expect(bottle.x).toBeGreaterThanOrEqual(stage.x);
        expect(bottle.right).toBeLessThanOrEqual(stage.x + stage.width);
        expect(bottle.top).toBeGreaterThanOrEqual(stage.y);
        expect(bottle.bottom).toBeLessThan(stage.y + stage.height);
      }
      const cards = (await page.locator('.feature-section').boundingBox())!;
      expect(Math.max(...bottles.map(b => b.bottom))).toBeLessThan(cards.y);
      if (width === 1920) {
        expect(island!.height).toBeGreaterThanOrEqual(490); expect(island!.height).toBeLessThanOrEqual(510);
        for (const side of [hot!,sweet!]) { expect(side.height).toBeGreaterThanOrEqual(410); expect(side.height).toBeLessThanOrEqual(440); }
        const group = (await page.locator('.home-v2-bottles').boundingBox())!;
        expect(group.width).toBeGreaterThanOrEqual(700); expect(group.width).toBeLessThanOrEqual(760);
        expect(Math.abs(group.x + group.width/2 - (stage.x + stage.width/2))).toBeLessThan(1);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      metrics[`${lang}-${width}`] = { bottles, layout: await page.locator('.hero-grid,.hero-copy,.hero-actions,.feature-section,.header-inner,.home-lower,.site-footer').evaluateAll(es => es.map(e => { const r = e.getBoundingClientRect(); return {class:e.className,x:r.x,y:r.y,width:r.width,height:r.height}; })) };
      await page.screenshot({ path: `docs/screenshots/home-hero-refinement/after-${lang}-${width}.png` });
    }
    writeFileSync(`docs/screenshots/home-hero-refinement/after-metrics-${lang}.json`, JSON.stringify(metrics,null,2));
    expect(errors).toEqual([]);
  });
}
