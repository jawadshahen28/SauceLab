import {enterQuote} from './helpers/quotes.js';
import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { analyzeMixture, addIngredient, createDraft, serializeMixture } from '@saucelab/shared';

test.use({ viewport: { width:1440,height:900 }, video:'on' });
const panel=(page:Page)=>page.getByTestId('flavor-analysis');
const total=(page:Page)=>page.getByTestId('mixture-total');
const signature=(page:Page)=>panel(page).getAttribute('data-analysis-signature');
async function add(page:Page,name:string,grams:string,expected:string){
  await page.getByRole('button',{name:`Select ${name}`,exact:true}).click();
  await expect(page.locator('.selected-bottle-stage h2')).toHaveText(name);
  await page.getByLabel('Quantity (g)',{exact:true}).fill(grams);
  await expect(page.getByLabel('Quantity (g)',{exact:true})).toHaveValue(grams);
  await page.getByRole('button',{name:'Add to Bowl',exact:true}).click();
  await expect(total(page)).toHaveText(`${expected}g`);
  await expect(page.getByRole('button',{name:'Add to Bowl',exact:true})).toBeEnabled();
}
async function reset(page:Page){await page.getByRole('button',{name:'Reset Lab',exact:true}).click();await page.getByRole('dialog').getByRole('button',{name:'Reset Lab',exact:true}).click();await expect(total(page)).toHaveText('0g');}
async function expand(page:Page){if(await panel(page).locator('.analysis-details').getAttribute('open')===null)await panel(page).locator('.analysis-details > summary').click();}
async function screenshot(page:Page,name:string){await page.evaluate(()=>{if(document.activeElement instanceof HTMLElement)document.activeElement.blur();scrollTo({top:0,behavior:'instant'});});await page.screenshot({path:`test-results/analysis-009-${name}.png`,fullPage:true});}

test('continuous real development analysis: 50 mayo + 30 chili + 20 mustard, mix, add, undo/redo, refresh and reset',async({page})=>{
  test.setTimeout(100_000);await page.emulateMedia({reducedMotion:'no-preference'});const errors:string[]=[];const requests:string[]=[];
  page.on('pageerror',(error)=>errors.push(error.message));page.on('request',(request)=>{if(request.url().includes('/api/analysis/'))requests.push(request.url());});
  await page.goto('/lab');
  // Start with a real UI reset before the uninterrupted required sequence.
  await add(page,'Real Mayonnaise','1','1');await reset(page);await screenshot(page,'empty');
  await add(page,'Real Mayonnaise','50','50');await expect(panel(page)).toHaveAttribute('data-analysis-status','provisional');await screenshot(page,'single');const single=await signature(page);
  await add(page,'Hot Chili Sauce','30','80');expect(await signature(page)).not.toBe(single);
  await add(page,'Yellow Mustard','20','100');const before=await signature(page);await screenshot(page,'multi');
  await expand(page);await expect(page.getByTestId('flavor-radar')).toBeVisible();await expect(panel(page).getByRole('meter')).toHaveCount(6);await screenshot(page,'details');
  await page.evaluate(()=>{
    const frames:{signature:string|null;phase:string|null;spoon:boolean}[]=[];
    Object.assign(window,{analysisMixFrames:frames});const end=performance.now()+7000;
    function frame(){frames.push({signature:document.querySelector('[data-analysis-signature]')?.getAttribute('data-analysis-signature')??null,phase:document.querySelector('[data-mix-phase]')?.getAttribute('data-mix-phase')??null,spoon:!!document.querySelector('[data-stage=mixing-spoon]')});if(performance.now()<end)requestAnimationFrame(frame);}requestAnimationFrame(frame);
  });
  await page.getByRole('button',{name:'Mix Sauce',exact:true}).click();await expect(page.locator('[data-mixing-status]')).toHaveAttribute('data-mixing-status','mixed');
  expect(await signature(page)).toBe(before);await expect(total(page)).toHaveText('100g');
  const frames=await page.evaluate(()=>(window as unknown as {analysisMixFrames:{signature:string|null;phase:string|null;spoon:boolean}[]}).analysisMixFrames);
  expect(frames.some((frame)=>frame.phase==='stirring'&&frame.spoon)).toBe(true);expect(frames.every((frame)=>frame.signature===before)).toBe(true);
  await expect(page.locator('[data-layer=blended-base]')).toHaveAttribute('data-estimated-color',JSON.parse(before!).color);
  await add(page,'Hot Chili Sauce','10','110');const after=await signature(page);expect(after).not.toBe(before);await expect(page.locator('[data-mixing-status]')).toHaveAttribute('data-mixing-status','needs-remixing');
  await page.getByRole('button',{name:'Undo',exact:true}).click();await expect(total(page)).toHaveText('100g');expect(await signature(page)).toBe(before);
  await page.getByRole('button',{name:'Redo',exact:true}).click();await expect(total(page)).toHaveText('110g');expect(await signature(page)).toBe(after);
  await page.reload();await expect(total(page)).toHaveText('110g');expect(await signature(page)).toBe(after);await screenshot(page,'restored-110g');
  const response=await page.request.post('/api/analysis/mixture',{data:{entries:[{ingredientId:'mayonnaise',sourceType:'progress-product',grams:50},{ingredientId:'hot-chili',sourceType:'progress-product',grams:40},{ingredientId:'mustard',sourceType:'progress-product',grams:20}]}});
  expect(response.status()).toBe(200);expect((await response.json()).data).toEqual(analyzeMixture({entries:[{ingredientId:'mayonnaise',sourceType:'progress-product',grams:50},{ingredientId:'hot-chili',sourceType:'progress-product',grams:40},{ingredientId:'mustard',sourceType:'progress-product',grams:20}]}));
  await reset(page);await expect(panel(page)).toHaveAttribute('data-analysis-status','empty');await expect(panel(page).getByRole('meter')).toHaveCount(0);expect(errors).toEqual([]);expect(requests).toEqual([]);
});

test('live analysis follows committed edits, removal and history; input alone changes nothing',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'});await page.goto('/lab');await add(page,'Real Mayonnaise','50','50');await add(page,'Hot Chili Sauce','50','100');const before=await signature(page);
  await page.getByRole('button',{name:'Edit Hot Chili Sauce quantity',exact:true}).click();await page.getByLabel('Quantity for Hot Chili Sauce (g)',{exact:true}).fill('25');expect(await signature(page)).toBe(before);await page.getByRole('button',{name:'Apply quantity',exact:true}).click();await expect(total(page)).toHaveText('75g');expect(await signature(page)).not.toBe(before);
  await page.getByRole('button',{name:'Undo',exact:true}).click();expect(await signature(page)).toBe(before);await page.getByRole('button',{name:'Redo',exact:true}).click();await page.getByRole('button',{name:'Remove Hot Chili Sauce',exact:true}).click();await expect(total(page)).toHaveText('50g');await expand(page);await expect(panel(page).locator('[data-sensory=creaminess] [role=meter]')).toHaveAttribute('aria-valuenow','9');
  await page.getByRole('button',{name:'Edit Real Mayonnaise quantity',exact:true}).click();await page.getByLabel('Quantity for Real Mayonnaise (g)',{exact:true}).fill('0.29');await page.getByRole('button',{name:'Apply quantity',exact:true}).click();await expect(total(page)).toHaveText('0.29g');await expect(page.getByTestId('flavor-radar')).toBeVisible();await expect(panel(page).locator('[data-sensory=creaminess] [role=meter]')).toHaveAttribute('aria-valuenow','9');
});

test('incomplete sensory/allergen information stays explicit and optional synthetic local prices remain user-entered',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'});await page.goto('/lab');await add(page,'Mexicano Flavor','50','50');await expand(page);await expect(page.getByTestId('flavor-radar')).toHaveCount(0);await expect(page.getByTestId('radar-incomplete')).toBeVisible();await expect(panel(page).locator('[data-sensory=sweetness]')).toContainText('Unknown');await expect(panel(page).locator('[data-sensory=sweetness] [role=meter]')).toHaveCount(0);
  await panel(page).locator('.analysis-sources > summary').click();await screenshot(page,'provenance');await panel(page).locator('.analysis-allergens > summary').click();await expect(panel(page).locator('.analysis-allergens')).toContainText('No verified declaration available');await screenshot(page,'allergens');
  await reset(page);await add(page,'Real Mayonnaise','50','50');await expand(page);await page.locator('.lab-action-cost').click();
  // Synthetic test-only values, entered through the UI. No seed, DB or verified product price.
  await enterQuote(page,'progress-product:mayonnaise','3.80');await expect(page.getByTestId('cup-cost')).toContainText('$0.20');await screenshot(page,'synthetic-user-price');
  const price=page.locator('[data-cost-ingredient="progress-product:mayonnaise"] input').first();await price.fill('-1');await expect(price).toHaveAttribute('aria-invalid','true');await expect(page.getByTestId('cup-cost')).toContainText('1 missing');await price.fill('');await expect(page.getByTestId('cup-cost')).toContainText('1 missing');
});

test('offline catalog fallback retains the same local analysis with no analysis API request',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'});await page.route('**/api/products',(route)=>route.abort());let analysisCalls=0;
  page.on('request',(request)=>{if(request.url().includes('/api/analysis/'))analysisCalls++;});
  await page.goto('/lab');await expect(page.locator('.shelf-ingredient')).toHaveCount(10);await add(page,'Real Mayonnaise','50','50');
  expect(JSON.parse((await signature(page))!).scores).toEqual([1,0,3,3,0,9]);expect(analysisCalls).toBe(0);
});

for(const language of ['en','ar','tr'] as const)test(`analysis localization, keyboard details and responsive layouts in ${language}`,async({page})=>{
  test.setTimeout(90_000);const strings=JSON.parse(readFileSync(`client/src/locales/${language}/translation.json`,'utf8'));
  const draft=addIngredient(addIngredient(createDraft(),{ingredientId:'mayonnaise',sourceType:'progress-product',grams:50}),{ingredientId:'hot-chili',sourceType:'progress-product',grams:50});
  await page.addInitScript(({language,value})=>{localStorage.setItem('saucelab.language',language);if(!sessionStorage.getItem('analysis-fixture')){localStorage.setItem('saucelab.lab.v1.guest',value);sessionStorage.setItem('analysis-fixture','1');}},{language,value:serializeMixture({past:[],present:draft,future:[]})});
  await page.goto('/lab');await expect(panel(page)).toContainText(strings.lab.final.liveAnalysis);const summary=panel(page).locator('.analysis-details > summary');await summary.focus();await page.keyboard.press('Enter');await expect(page.getByTestId('flavor-radar')).toBeVisible();await expect(panel(page).getByRole('meter')).toHaveCount(6);
  for(const width of [1920,1440,1366,1024,768,390,360]){await page.setViewportSize({width,height:width===1366?768:900});await expect(page.locator('html')).toHaveAttribute('lang',language);await expect(page.locator('html')).toHaveAttribute('dir',language==='ar'?'rtl':'ltr');expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);const chart=await page.getByTestId('flavor-radar').boundingBox();expect(chart!.width).toBeLessThanOrEqual(width);await screenshot(page,`${language}-${width}`);}
  await summary.focus();await page.keyboard.press('Enter');await expect(page.getByTestId('flavor-radar')).not.toBeVisible();await page.reload();await expect(panel(page)).toContainText(strings.lab.final.liveAnalysis);await expect(total(page)).toHaveText(language==='ar'?/^(100|١٠٠)غ$/:'100g');
});
