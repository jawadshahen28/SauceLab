import { test, expect } from '@playwright/test';
import { seedProducts } from '@saucelab/shared';
import { writeFileSync, mkdirSync } from 'node:fs';
import type { Page } from '@playwright/test';

async function mockCatalog(page: Page) {
  await page.route('**/api/**', route => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/api/products') return route.fulfill({ json: { data: seedProducts, meta: { count:10,total:10,source:'mongodb' } } });
    const product = seedProducts.find(p => path === `/api/products/${p.id}` || path === `/api/products/${p.slug}`);
    if (product) return route.fulfill({ json: { data:product,meta:{source:'mongodb'} } });
    return route.fulfill({ status:503,json:{error:{code:'SERVICE_UNAVAILABLE'}} });
  });
}

for (const lang of ['ar','en','tr']) test(`Products V2 ${lang}: responsive catalog, canonical artwork and route isolation`, async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await mockCatalog(page);
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.addInitScript(language => localStorage.setItem('saucelab.language',language),lang);
  await page.goto('/products');
  await expect(page.locator('.catalog-card')).toHaveCount(10);
  expect(await page.locator('.catalog-card h2').evaluateAll(es => es.map(e => e.id))).toEqual(seedProducts.map(p => `product-${p.id}`));
  const files = ['mexicano','barbecue','hot-chili','hot-ketchup','regular-ketchup','amba','yellow-mustard','thousand-island','sweet-chili','real-mayonnaise'];
  for (let i=0;i<files.length;i++) await expect(page.locator('.catalog-card-image img').nth(i)).toHaveAttribute('src',`/assets/products-redesign/bottles/${files[i]}.webp`);
  await expect(page.locator('.supporting-tile img')).toHaveCount(12);
  await expect(page.locator('html')).toHaveAttribute('lang',lang);
  await expect(page.locator('html')).toHaveAttribute('dir',lang==='ar'?'rtl':'ltr');
  const metrics: unknown[]=[];
  for (const [width,height] of [[1104,619],[1440,900],[1366,768],[1920,1080],[768,1024],[390,844],[320,844]]) {
    await page.setViewportSize({width:width!,height:height!});
    await page.locator('img').evaluateAll(es => Promise.all(es.map(e => { if (!(e instanceof HTMLImageElement)) throw new Error('Expected image');e.loading='eager';return e.decode(); })));
    expect(await page.evaluate(() => document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    const grid = await page.locator('.catalog-grid').evaluate(e => ({columns:getComputedStyle(e).gridTemplateColumns.split(' ').length,top:e.getBoundingClientRect().top}));
    expect(grid.columns).toBe(width!>=1000?4:width!>720?3:width!>350?2:1);
    const searchBounds = (await page.locator('.search-row').boundingBox())!;
    const metaBounds = (await page.locator('.catalog-results-meta').boundingBox())!;
    expect(metaBounds.y).toBeGreaterThanOrEqual(searchBounds.y + searchBounds.height);
    await expect(page.locator('.catalog-editorial-note')).toBeVisible();
    const hero = (await page.locator('.sl-pv2-hero').boundingBox())!;
    const title = (await page.locator('.sl-pv2-copy').boundingBox())!;
    const scene = (await page.locator('.sl-pv2-scene').boundingBox())!;
    expect(title.y).toBeGreaterThanOrEqual(hero.y);
    expect(title.y+title.height).toBeLessThanOrEqual(hero.y+hero.height+1);
    if(width!>720) expect(scene.x).toBeLessThan(title.x);
    if(width===1104) {expect(hero.height).toBeGreaterThanOrEqual(195);expect(hero.height).toBeLessThanOrEqual(210);expect(grid.top).toBeGreaterThan(308);expect(grid.top).toBeLessThan(340);}
    expect(await page.locator('.catalog-card-image img').evaluateAll(es => es.every(e => {
      if (!(e instanceof HTMLImageElement)) return false;
      const c=document.createElement('canvas');c.width=e.naturalWidth;c.height=e.naturalHeight;
      const ctx=c.getContext('2d')!;ctx.drawImage(e,0,0);const data=ctx.getImageData(0,0,c.width,c.height).data;
      let clear=0,opaque=0;for(let i=3;i<data.length;i+=4){if(data[i]===0)clear++;if(data[i]!>200)opaque++;}
      return clear>1000&&opaque>1000;
    }))).toBe(true);
    metrics.push({width,height,grid,hero,title,scene});
    await page.screenshot({path:`docs/screenshots/products-v2/after-${lang}-${width}.png`,fullPage:true});
    if(lang==='ar'&&width===1104) await page.screenshot({path:'docs/screenshots/products-v2/reference-comparison-after.png'});
  }
  mkdirSync('docs/screenshots/products-v2',{recursive:true});
  writeFileSync(`docs/screenshots/products-v2/metrics-${lang}.json`,JSON.stringify(metrics,null,2));
  await page.getByRole('searchbox').fill('no-sauce-matches-this');
  await expect(page.locator('.catalog-card')).toHaveCount(0);
  await expect(page.locator('.sl-pv2-hero-bottle')).toHaveCount(3);
  await page.locator('.catalog-empty button').click();
  await expect(page.locator('.catalog-card')).toHaveCount(10);
  expect(errors).toEqual([]);
});

test('Products V2: all ten details and Lab handoffs remain functional',async({page})=>{
  test.setTimeout(120_000);await mockCatalog(page);await page.goto('/products');
  for(const p of seedProducts){
    const card=page.locator('.catalog-card').filter({has:page.locator(`#product-${p.id}`)});
    await expect(card.locator('.catalog-details-link')).toHaveAttribute('href',`/products/${p.slug}`);
    await expect(card.locator('.button')).toHaveAttribute('href',`/lab?product=${p.id}`);
    await card.locator('.catalog-details-link').click();
    await expect(page.getByRole('heading',{level:1})).toHaveText(p.names.en);
    await expect(page.locator('.products-v2-shell')).toHaveCount(0);
    await page.goto('/products');
    await card.locator('.button').click();
    await expect(page).toHaveURL(`/lab?product=${p.id}`);
    await expect(page.locator('.selected-product-panel h2')).toHaveText(p.names.en, {timeout:15_000});
    await expect(page.locator('.products-v2-shell')).toHaveCount(0);
    await page.goto('/products');
  }
});

test('Products V2: honest offline preview, retry and Home pixels preserved',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'});await mockCatalog(page);
  await page.addInitScript(()=>localStorage.setItem('saucelab.language','ar'));
  await page.setViewportSize({width:1440,height:900});await page.goto('/');await expect(page.locator('.home-hero-composition')).toBeVisible();
  await page.locator('img').evaluateAll(es=>Promise.all(es.map(e=>{if(!(e instanceof HTMLImageElement))throw new Error('Expected image');return e.decode();})));
  const before=await page.screenshot({path:'docs/screenshots/products-v2/home-before-regression.png'});
  await page.goto('/products');await expect(page.locator('.sl-pv2')).toBeVisible();
  await page.goto('/');await expect(page.locator('.home-hero-composition')).toBeVisible();
  await page.locator('img').evaluateAll(es=>Promise.all(es.map(e=>{if(!(e instanceof HTMLImageElement))throw new Error('Expected image');return e.decode();})));
  const after=await page.screenshot({path:'docs/screenshots/products-v2/home-after.png'});
  const pixelComparison = await page.evaluate(async images => {
    const buffers: Uint8ClampedArray[] = [];
    for(const src of images) {
      const image = new Image();image.src=src;await image.decode();
      const canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;
      const ctx=canvas.getContext('2d')!;ctx.drawImage(image,0,0);buffers.push(ctx.getImageData(0,0,canvas.width,canvas.height).data);
    }
    let max=0,changed=0;for(let i=0;i<buffers[0]!.length;i+=4){let delta=0;for(let c=0;c<4;c++)delta=Math.max(delta,Math.abs(buffers[0]![i+c]!-buffers[1]![i+c]!));max=Math.max(max,delta);if(delta>0)changed++;}return {max,changed};
  }, [before,after].map(buffer=>'data:image/png;base64,'+buffer.toString('base64')));
  // Subpixel border rounding is limited to a few pixels, with unchanged layout.
  expect(pixelComparison.max).toBeLessThanOrEqual(2);
  expect(pixelComparison.changed).toBeLessThanOrEqual(32);
  writeFileSync('docs/screenshots/products-v2/home-pixel-comparison.json',JSON.stringify(pixelComparison));
  await page.route('**/api/products',route=>route.fulfill({status:503,json:{error:{code:'DATABASE_UNAVAILABLE'}}}));
  await page.goto('/products');
  await expect(page.locator('.source-fallback')).toBeVisible();await expect(page.locator('.catalog-card')).toHaveCount(10);
  await page.locator('.catalog-source-notice button').click();await expect(page.locator('.source-fallback')).toBeVisible();
  await page.screenshot({path:'docs/screenshots/products-v2/offline-ar-1440.png'});
});
