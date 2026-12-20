import {test,expect,type Page} from '@playwright/test';
import {seedProducts,unknownIngredientLabelData,type Product} from '@saucelab/shared';
import {readFileSync,mkdirSync} from 'node:fs';
const directory='docs/screenshots/details-v2-004-1/products';mkdirSync(directory,{recursive:true});
const copy=(language:string)=>JSON.parse(readFileSync(`client/src/locales/${language}/translation.json`,'utf8'));
async function fixtures(page:Page,products:Product[]=[...seedProducts]){
 await page.route('**/api/auth/me',route=>route.fulfill({status:401,json:{error:{code:'UNAUTHENTICATED'}}}));
 await page.route('**/api/products',route=>route.fulfill({json:{data:products,meta:{count:products.length,total:products.length,source:'mongodb'}}}));
 await page.route('**/api/ai/**',route=>route.fulfill({status:503,json:{error:{code:'ISOLATED_NO_PROVIDER'}}}));
}
async function settled(page:Page){await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(image=>image.decode().catch(()=>undefined)));await new Promise<void>(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done())));});}
for(const language of ['en','ar','tr'])test(`ten original product details and exact Lab destinations in ${language}`,async({page})=>{
 test.setTimeout(180000);const c=copy(language);await fixtures(page);await page.addInitScript(lang=>localStorage.setItem('saucelab.language',lang),language);
 for(const product of seedProducts){
  await page.setViewportSize({width:1440,height:1000});await page.goto('/products');
  const card=page.locator(`.catalog-card-image[href="/products/${product.slug}"]`),canonicalSrc=await card.locator('img').getAttribute('src');
  await card.click();
  await expect(page.locator('#product-detail-title')).toHaveText(product.names[language as 'en'|'ar'|'tr']);await expect(page.locator('.pd-bottle img')).toHaveAttribute('src',canonicalSrc!);
  await expect(page.locator('.pd-bottle img')).not.toHaveAttribute('srcset');
  await expect(page.locator('html')).toHaveAttribute('dir',language==='ar'?'rtl':'ltr');
  expect(await page.locator('.pd-primary').getAttribute('href')).toBe('/lab?product='+product.id);
  await expect(page.locator('.pd-description')).toHaveText(product.descriptions[language as 'en'|'ar'|'tr']);
  await expect(page.locator('.pd-usage')).toContainText(product.suggestedUses[language as 'en'|'ar'|'tr']);
  for(const pairing of product.pairings)await expect(page.locator('.pd-pairing')).toContainText(c.catalog.pairings[pairing]);
  await expect(page.locator('.product-nutrition-data > ul > li')).toHaveCount(5);
  for(const [index,key]of (['energyKcal','proteinG','carbohydratesG','fatG','sodiumMg']as const).entries()){
   const value=product.nutritionData!.values[key],row=page.locator('.product-nutrition-data > ul > li').nth(index);
   const expected=value===null?c.catalog.information.valueUnknown:await page.evaluate(({value,language})=>new Intl.NumberFormat(language,{maximumFractionDigits:2}).format(value),{value,language});
   await expect(row).toContainText(expected);for(const status of product.nutritionData!.fieldSources[key].statuses)await expect(row).toContainText(c.catalog.information.dataStatus[status]);
  }
  for(const width of [1440,390]){await page.setViewportSize({width,height:width===390?844:1000});await settled(page);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
   expect(await page.locator('.pd-bottle img').evaluate(img=>(img as HTMLImageElement).complete&&(img as HTMLImageElement).naturalWidth>0)).toBe(true);
   if(language==='en'||['hot-chili','amba','mustard','mayonnaise'].includes(product.id))await page.screenshot({path:`${directory}/${language}-${product.id}-${width}.png`,fullPage:true});
   expect(await page.locator('.pd-bottle img').evaluate(img=>getComputedStyle(img).objectFit)).toBe('contain');
  }
  await page.locator('.pd-primary').click();await expect(page).toHaveURL(new RegExp('/lab\\?product='+product.id+'$'));await expect(page.locator('.selected-bottle-stage h2')).toHaveText(product.names[language as 'en'|'ar'|'tr']);await expect(page.getByTestId('mixture-total')).toContainText('0');
  await page.goBack();await page.locator('.pd-back').click();await expect(page).toHaveURL('/products');
 }
});

test('provenance, conflicting lists, original basis and all supplied measured fields remain available',async({page})=>{
 await fixtures(page);await page.goto('/products/amba');await expect(page.locator('.product-ingredient-label')).toHaveCount(2);await expect(page.locator('.pd-ingredients')).toContainText('conflict');await expect(page.locator('.product-allergen-evidence')).toContainText('precautionary warning');
 await page.goto('/products/barbecue');await page.getByRole('tab').nth(2).click();const original=page.locator('.product-original-nutrition');await original.locator('summary').click();await expect(original).toContainText('35 g');await expect(original).toContainText('45 kcal');
 await page.goto('/products/mustard');await expect(page.locator('.product-nutrition-data > ul > li').first()).toContainText('Requires review');
 await page.goto('/products/mayonnaise');await page.getByRole('tab').nth(2).click();await expect(page.locator('.product-nutrition-data > ul > li').nth(1)).toContainText('Not supplied');await page.locator('.pd-data-notes > summary').click();await expect(page.locator('.pd-data-notes')).toContainText('not independently verified');
 const measured=structuredClone(seedProducts[2]!);const date='2026-12-12T10:00:00.000Z';measured.sensoryProfile={kind:'human-rating',scale:'0-10',sweetness:2,saltiness:3,sourness:4,spiciness:5,creaminess:null,source:'Isolated human-rating fixture',recordedAt:date};measured.measuredPh={value:5.4,unit:'pH',method:'Isolated method',source:'Isolated fixture',measuredAt:date};measured.colorMeasurement={space:'CIELAB',l:60,a:4,b:9,illuminant:'D65',instrument:'Isolated instrument',source:'Isolated fixture',measuredAt:date};measured.textureObservations=[{kind:'observation',description:'Isolated texture observation',source:'Isolated fixture',recordedAt:date}];measured.price={amount:2.5,currency:'USD',basis:'per-package',source:'Isolated price fixture',verifiedAt:null};
 await fixtures(page,seedProducts.map(p=>p.id===measured.id?measured:p));await page.goto('/products/hot-chili');await expect(page.locator('.pd-sensory-data')).toContainText('Human rating');await expect(page.locator('.pd-sensory-data')).toContainText('Isolated human-rating fixture');await expect(page.locator('.pd-ph')).toContainText('5.4 pH');await expect(page.locator('.pd-color')).toContainText('CIELAB: L 60, a 4, b 9');await expect(page.locator('.pd-texture')).toContainText('Observation');await expect(page.locator('.pd-price')).toContainText('$2.50');
});

test('missing data, explicit API fallback and unknown routes stay honest',async({page})=>{
 const unknown=structuredClone(seedProducts[2]!);unknown.nutritionData=null;unknown.nutrition=null;unknown.ingredients=null;unknown.ingredientLabels=structuredClone(unknownIngredientLabelData);await fixtures(page,[unknown]);await page.goto('/products/hot-chili');await expect(page.locator('.pd-nutrition')).toContainText('not available');await expect(page.locator('.pd-ingredients')).toContainText('not been provided');await expect(page.locator('.pd-allergens')).toContainText('not been verified');
 await page.route('**/api/products',route=>route.abort('failed'));await page.goto('/products/hot-chili');await expect(page.locator('.catalog-source-notice')).toBeVisible();await expect(page.locator('#product-detail-title')).toHaveText('Hot Chili Sauce');await page.goto('/products/not-a-real-sauce');await expect(page.getByRole('heading',{name:copy('en').catalog.notFoundTitle,exact:true})).toBeVisible();
});
