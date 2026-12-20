import {mkdirSync,readFileSync} from 'node:fs';
import {expect,test,type Page} from '@playwright/test';
import {seedProducts} from '@saucelab/shared';

const supplied=JSON.parse(readFileSync('server/src/data/progress-stores.json','utf8')) as Record<string,unknown>[];
const stores=supplied.map(row=>({...row,version:1,photoUrl:null,availabilitySource:'owner-reported'}));
const tiny=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l9sAAAAASUVORK5CYII=','base64');
const screenshots='docs/screenshots/v2-013';
mkdirSync(screenshots,{recursive:true});
async function setup(page:Page,language:string,unavailable=false){
 await page.addInitScript(value=>localStorage.setItem('saucelab.language',value),language);
 await page.route('**/api/auth/me',route=>route.fulfill({status:401,json:{error:{code:'UNAUTHENTICATED'}}}));
 await page.route('**/api/products',route=>route.fulfill({json:{data:seedProducts,meta:{source:'mongodb',count:10,total:10}}}));
 await page.route('**/api/stores',route=>route.fulfill(unavailable?{status:503,json:{error:{code:'DATABASE_UNAVAILABLE',message:'Database unavailable'}}}:{json:{data:stores}}));
 await page.route('**/api/stores/routing',route=>route.fulfill({json:{data:{driving:false,walking:false}}}));
 await page.route('https://tile.openstreetmap.org/**',route=>route.fulfill({contentType:'image/png',body:tiny}));
}
for(const language of ['en','ar','tr'])for(const width of [1440,390])test(`${language} ${width}px stores and proposed truck`,async({page})=>{
 await setup(page,language);await page.setViewportSize({width,height:width===390?844:900});await page.goto('/where-to-buy');
 await expect(page.locator('.lv-card')).toHaveCount(6);
 await expect(page.locator('.lv-truck-card')).toHaveCount(1);
 await expect(page.locator('.lv-truck-pin')).toHaveCount(1);
 await expect(page.locator('html')).toHaveAttribute('dir',language==='ar'?'rtl':'ltr');
 await expect.poll(()=>page.locator('.lv-truck-card img').evaluate((image:HTMLImageElement)=>image.naturalWidth)).toBeGreaterThan(0);
 const words=JSON.parse(readFileSync(`client/src/locales/${language}/translation.json`,'utf8')).stores;
 await page.getByRole('button',{name:words.Adana,exact:true}).click();
 await expect(page.locator('.lv-card')).toHaveCount(3);
 await expect(page.locator('.lv-truck-pin')).toHaveCount(0);
 await page.getByRole('button',{name:words.Istanbul,exact:true}).click();
 await expect(page.locator('.lv-card')).toHaveCount(3);
 await expect(page.locator('.lv-truck-pin')).toHaveCount(1);
 await page.locator('.lv-truck-pin').click();
 await expect(page.locator('.lv-truck-popup')).toBeVisible();
 await expect.poll(()=>page.locator('.lv-truck-popup img').evaluate((image:HTMLImageElement)=>image.naturalWidth)).toBeGreaterThan(0);
 const popup=await page.locator('.leaflet-popup').boundingBox(),surface=await page.locator('.lv-map').boundingBox();
 expect(popup!.y).toBeGreaterThanOrEqual(surface!.y-1);
 await expect(page.locator('.lv-truck-card')).toHaveAttribute('data-active','true');
 await page.locator('.lv-truck-pick').click();
 await expect(page.locator('.lv-truck-card')).toHaveAttribute('data-active','true');
 await expect(page.locator('.lv-truck-popup')).toBeVisible();
 const cardFits=await page.locator('.lv-truck-card').evaluate(card=>card.getBoundingClientRect().bottom<=card.parentElement!.getBoundingClientRect().bottom+1);
 expect(cardFits).toBe(true);
 await expect.poll(async()=>Number((await page.locator('.leaflet-tile').first().getAttribute('src'))?.split('/').at(-3))).toBe(15);
 await page.evaluate(()=>scrollTo(0,0));
 await page.screenshot({path:`${screenshots}/truck-${language}-${width}.png`,fullPage:true});
 await page.getByRole('button',{name:words.mobileTruck,exact:true}).first().click();
 await expect(page.locator('.lv-card')).toHaveCount(0);
 await expect(page.locator('.lv-truck-card')).toHaveCount(1);
 await page.locator('.lv-truck-pin').click();await expect(page.locator('.lv-truck-popup')).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
test('database unavailable uses the supplied directory with an explicit preview notice and retry',async({page})=>{
 await setup(page,'en',true);await page.goto('/where-to-buy');
 await expect(page.locator('.lv-card')).toHaveCount(6);
 await expect(page.locator('.lv-notices')).toContainText('directory preview');
 await expect(page.locator('.lv-truck-card')).toHaveCount(1);
 await page.getByRole('button',{name:'Try again'}).click();
 await expect(page.locator('.lv-card')).toHaveCount(6);
 await expect(page.locator('.lv-notices')).toContainText('directory preview');
 await page.screenshot({path:`${screenshots}/directory-preview-en-1440.png`,fullPage:true});
});
test('live localhost request shows six supplied stores or six database records with honest provenance',async({page,request})=>{
 const api=await request.get('http://localhost:5000/api/stores');
 expect([200,503]).toContain(api.status());
 await page.addInitScript(()=>localStorage.setItem('saucelab.language','en'));
 await page.goto('/where-to-buy');
 await expect(page.locator('.lv-card')).toHaveCount(6);
 await expect(page.locator('.lv-truck-pin')).toHaveCount(1);
 if(api.status()===503)await expect(page.locator('.lv-notices')).toContainText('directory preview');
 else {expect((await api.json()).data).toHaveLength(6);await expect(page.locator('.lv-notices')).not.toContainText('directory preview');}
 if(process.env.V2_013_CAPTURE_REAL_TILES==='1')await page.locator('.leaflet-tile-loaded').first().waitFor({timeout:15_000});
 await page.evaluate(()=>scrollTo(0,0));
 await page.screenshot({path:`${screenshots}/live-local-en-1440.png`,fullPage:true});
 await page.locator('.lv-truck-pick').click();
 await expect(page.locator('.lv-truck-popup')).toBeVisible();
 if(process.env.V2_013_CAPTURE_REAL_TILES==='1')await expect.poll(async()=>Number((await page.locator('.leaflet-tile-loaded').first().getAttribute('src'))?.split('/').at(-3))).toBe(15);
 await page.evaluate(()=>scrollTo(0,0));
 await page.screenshot({path:`${screenshots}/live-truck-en-1440.png`,fullPage:true});
});
