import {test,expect,type Page} from '@playwright/test';
import {readFileSync,mkdirSync} from 'node:fs';
import {seedProducts} from '@saucelab/shared';
const rows=JSON.parse(readFileSync('server/src/data/progress-stores.json','utf8')).map((s:object)=>({...s,version:1,photoUrl:null,availabilitySource:'owner-reported'}));
const copy=(lang:string)=>JSON.parse(readFileSync(`client/src/locales/${lang}/translation.json`,'utf8')).stores;
const tiny=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l9sAAAAASUVORK5CYII=','base64');
async function fixture(page:Page,lang='en',offline=false){
 await page.addInitScript(l=>{if(!localStorage.getItem('saucelab.language'))localStorage.setItem('saucelab.language',l)},lang);
 await page.route('**/api/auth/me',r=>r.fulfill({status:401,json:{error:{code:'UNAUTHENTICATED'}}}));
 await page.route('**/api/products',r=>r.fulfill({json:{data:seedProducts,meta:{source:'mongodb',count:10,total:10}}}));
 await page.route('**/api/stores',r=>r.fulfill({json:{data:rows}}));
 await page.route('**/api/stores/routing',r=>r.fulfill({json:{data:{driving:false,walking:false}}}));
 await page.route('https://tile.openstreetmap.org/**',r=>offline?r.abort():r.fulfill({contentType:'image/png',body:tiny}));
}
for(const lang of ['en','ar','tr'])test(`V2 responsive geometry, persistence and accessibility in ${lang}`,async({page})=>{
 await fixture(page,lang);await page.emulateMedia({reducedMotion:'reduce'});await page.goto('/where-to-buy');await expect(page.locator('.lv-card')).toHaveCount(6);mkdirSync('docs/screenshots/locator-v2',{recursive:true});
 for(const [width,height] of [[1586,992],[1366,768],[1920,1080],[768,1024],[390,844],[320,740]]){
  await page.setViewportSize({width:width!,height:height!});await page.evaluate(async()=>{await document.fonts.ready;await new Promise<void>(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r())))});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  const map=await page.locator('.lv-map').boundingBox(),tiles=await page.locator('.leaflet-container').boundingBox();expect(map!.width).toBeGreaterThan(250);expect(Math.abs(tiles!.height-(map!.height-6))).toBeLessThan(2);expect(Math.abs(tiles!.width-(map!.width-6))).toBeLessThan(2);
  for(const marker of await page.locator('.leaflet-marker-icon').all()){const box=await marker.boundingBox();expect(box!.x).toBeGreaterThanOrEqual(map!.x);expect(box!.x+box!.width).toBeLessThanOrEqual(map!.x+map!.width);expect(box!.y).toBeGreaterThanOrEqual(map!.y);expect(box!.y+box!.height).toBeLessThanOrEqual(map!.y+map!.height)}
  const list=await page.locator('.lv-list').boundingBox();if(width!>880){expect(lang==='ar'?list!.x>map!.x:list!.x<map!.x).toBe(true)}else{const modes=await page.locator('.lv-modes').boundingBox();expect(modes!.y).toBeGreaterThan(map!.y);expect(list!.y).toBeGreaterThan(modes!.y)}
  await page.screenshot({path:`docs/screenshots/locator-v2/layout-${lang}-${width}.png`,fullPage:true});
 }
 await page.reload();await expect(page.locator('html')).toHaveAttribute('lang',lang);await expect(page.locator('html')).toHaveAttribute('dir',lang==='ar'?'rtl':'ltr');await expect(page.locator('.site-header')).toHaveCount(1);await expect(page.locator('.desktop-nav a[href="/where-to-buy"]')).toHaveClass(/is-active/);
});
test('V2 initial fit, card popup, marker reveal without page scroll and cross-language search',async({page})=>{
 await fixture(page);await page.setViewportSize({width:1586,height:992});await page.goto('/where-to-buy');await expect(page.locator('.leaflet-marker-icon:not(.lv-truck-pin)')).toHaveCount(4);
 const tile=await page.locator('.leaflet-tile').first().getAttribute('src');expect(Number(tile!.split('/').at(-3))).toBeLessThan(9);
 await page.locator('.leaflet-marker-icon:not(.lv-truck-pin)').last().click();await expect(page.locator('.lv-card[data-active=true]')).toContainText('01 Adana');expect(await page.locator('.lv-scroll').evaluate(el=>el.scrollTop)).toBeGreaterThan(0);expect(await page.evaluate(()=>scrollY)).toBe(0);
 await page.locator('.lv-scroll').evaluate(el=>{el.scrollTop=0});await page.locator('.lv-pick').first().click();await expect(page.locator('.lv-popup')).toContainText('ÖZMAR');await expect(page.locator('.lv-card')).toHaveCount(6);await expect(page.locator('.lv-selected-pin')).toHaveCount(1);
 await expect.poll(async()=>Number((await page.locator('.leaflet-tile').first().getAttribute('src'))!.split('/').at(-3))).toBe(15);
 for(const mode of ['driving','walking','transit']){await page.getByRole('button',{name:copy('en')[mode],exact:true}).click();expect(new URL((await page.locator('.lv-popup a').getAttribute('href'))!).searchParams.get('travelmode')).toBe(mode)}
 const search=page.getByRole('searchbox');for(const q of ['إسطنبول','istanbul','İstanbul']){await search.fill(q);await expect(page.locator('.lv-card')).toHaveCount(3);await expect(page.locator('.lv-popup')).toHaveCount(0)}await search.fill('أضنة');await expect(page.locator('.lv-card')).toHaveCount(3);await search.fill('');await expect(page.locator('.lv-card')).toHaveCount(6);
 await page.getByRole('button',{name:copy('en').Istanbul,exact:true}).click();await page.locator('.lv-pick').filter({hasText:'Desmar'}).click();await expect(page.locator('.lv-popup')).toHaveCount(0);await expect(page.locator('.sl-selected')).toContainText(copy('en').pinPending);expect(new URL((await page.locator('.sl-navigate').getAttribute('href'))!).searchParams.get('destination')).toContain('Desmar');await expect(page.locator('.lv-sources a')).toHaveCount(1);
});
test('V2 offline map leaves six cards and genuine directions accessible',async({page})=>{
 await fixture(page,'en',true);await page.goto('/where-to-buy');await expect(page.locator('.lv-tile-error')).toContainText(copy('en').tileError);await expect(page.locator('.lv-card')).toHaveCount(6);for(const link of await page.locator('.lv-card .lv-directions').all())expect(await link.getAttribute('href')).toMatch(/^https:\/\/www.google.com\/maps\/dir\//);await page.locator('.lv-pick').first().click();await expect(page.locator('.sl-navigate')).toBeVisible();
});
test('V2 fallback fullscreen and Escape resize the existing map',async({page})=>{
 await fixture(page);await page.addInitScript(()=>Object.defineProperty(Element.prototype,'requestFullscreen',{value:undefined}));await page.goto('/where-to-buy');await page.getByRole('button',{name:copy('en').fullscreen,exact:true}).click();await expect(page.locator('.lv-fullscreen')).toBeVisible();await expect.poll(()=>page.locator('.leaflet-container').evaluate(el=>el.clientHeight)).toBe(720);await page.keyboard.press('Escape');await expect(page.locator('.lv-fullscreen')).toHaveCount(0);const h=await page.locator('.lv-map').evaluate(el=>el.clientHeight);await expect.poll(()=>page.locator('.leaflet-container').evaluate(el=>el.clientHeight)).toBe(h);
});

test('V2 keyboard list selection and language switching remain functional',async({page})=>{
 await fixture(page);await page.setViewportSize({width:1586,height:992});await page.goto('/where-to-buy');await expect(page.locator('.lv-card')).toHaveCount(6);
 await page.locator('.lv-scroll').focus();await page.keyboard.press('ArrowDown');await expect.poll(()=>page.locator('.lv-scroll').evaluate(el=>el.scrollTop)).toBeGreaterThan(0);
 await page.locator('.lv-pick').first().focus();await page.keyboard.press('Enter');await expect(page.locator('.lv-popup')).toContainText('ÖZMAR');
 await page.locator('.site-footer button[lang=ar]').click();await expect(page.locator('html')).toHaveAttribute('dir','rtl');await page.reload();await expect(page.locator('html')).toHaveAttribute('lang','ar');await expect(page.locator('.lv-card')).toHaveCount(6);
});
