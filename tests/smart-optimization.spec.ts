import { test, expect, type Page } from '@playwright/test';
import { mkdirSync, readFileSync } from 'node:fs';
import { createDraft, addIngredient, serializeMixture, analyzeMixture, seedProducts, type AssistantRequest, type RecipeProposal } from '@saucelab/shared';
import { enterQuote } from './helpers/quotes.js';
const root='docs/screenshots/smart-optimization';mkdirSync(root,{recursive:true});
const base=[{ingredientId:'mayonnaise',sourceType:'progress-product' as const,grams:50},{ingredientId:'hot-chili',sourceType:'progress-product' as const,grams:30},{ingredientId:'ketchup',sourceType:'progress-product' as const,grams:20}];
async function prepare(page:Page,language='en'){
 let draft=createDraft();for(const entry of base)draft=addIngredient(draft,entry);
 await page.addInitScript(({saved,language})=>{localStorage.setItem('saucelab.language',language);if(!sessionStorage.getItem('smart-seeded')){localStorage.setItem('saucelab.lab.v1.guest',saved);sessionStorage.setItem('smart-seeded','1');}},{saved:serializeMixture({past:[],present:draft,future:[]}),language});
 const requests:AssistantRequest[]=[];
 await page.route('**/api/**',route=>{const path=new URL(route.request().url()).pathname;
  if(path==='/api/products')return route.fulfill({json:{data:seedProducts,meta:{count:10,total:10,source:'mongodb'}}});
  if(path==='/api/auth/me')return route.fulfill({status:401,json:{error:{code:'UNAUTHENTICATED'}}});
  if(path==='/api/ai/status')return route.fulfill({json:{data:{configured:true,provider:'isolated-test'}}});
  if(path==='/api/ai/chat'){
   const request=route.request().postDataJSON() as AssistantRequest;requests.push(request);
   const entries=request.development?.operation==='additive'?[{ingredientId:'mayonnaise',sourceType:'progress-product' as const,grams:30}]:[{ingredientId:'mayonnaise',sourceType:'progress-product' as const,grams:request.development?.goal==='reduceCost'?5:request.development?.goal==='increaseHeat'?20:80},{ingredientId:'hot-chili',sourceType:'progress-product' as const,grams:request.development?.goal==='increaseHeat'?70:10},{ingredientId:'ketchup',sourceType:'progress-product' as const,grams:request.development?.goal==='reduceCost'?85:10}];
   const proposal:RecipeProposal={id:'isolated-optimized',name:'Isolated optimized sauce',description:'Test fixture only. Adjust the proportions for the selected goal.',entries,totalGrams:request.development?.operation==='additive'?30:100,steps:['Weigh the ingredients.','Mix and taste in your kitchen.'],...(request.development?.operation==='additive'?{operation:'additive' as const,baseEntries:request.entries}:{})};
   return route.fulfill({json:{data:{message:'Isolated optimization response.',proposals:[proposal]}}});
  }
  return route.fulfill({status:503,json:{error:{code:'ISOLATED_TEST_ONLY'}}});
 });return requests;
}
const copy=(lang='en')=>JSON.parse(readFileSync(`client/src/locales/${lang}/translation.json`,'utf8'));
async function agree(page:Page,lang='en'){await expect(page.locator('html')).toHaveAttribute('lang',lang);await expect(page.locator('.assistant-first-use')).toHaveCount(0);}
test.use({viewport:{width:1440,height:1000},reducedMotion:'reduce'});

for(const lang of ['en','ar','tr'])test(`simple optimization, first use and responsive drawer in ${lang}`,async({page})=>{
 test.setTimeout(60_000);const requests=await prepare(page,lang),c=copy(lang);await page.goto('/lab');
 await page.locator('.lab-toolbar-optimize').scrollIntoViewIfNeeded();
 const before=await page.locator('.mixing-bowl').boundingBox();await page.locator('.lab-toolbar-optimize').click();
 expect(await page.locator('.mixing-bowl').boundingBox()).toEqual(before);
 await expect(page.locator('.assistant-inline-disclosure').filter({visible:true})).toContainText('Google Gemini');await expect(page.locator('.assistant-first-use input[type=checkbox]')).toHaveCount(0);
 await page.screenshot({path:`${root}/privacy-${lang}-1440.png`});expect(requests).toHaveLength(0);await agree(page,lang);
 await expect(page.getByRole('heading',{name:c.assistant.smart.title,exact:true})).toBeVisible();await expect(page.locator('.smart-goal')).toHaveCount(4);
 await expect(page.locator('.smart-advanced')).not.toHaveAttribute('open','');
 for(const width of [1440,768,390]){await page.setViewportSize({width,height:width===390?844:1000});await page.locator('.assistant-conversation').evaluate(e=>e.scrollTo(0,0));await expect(page.locator('.smart-goal')).toHaveCount(4);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await page.screenshot({path:`${root}/optimization-${lang}-${width}.png`});}
 await expect(page.locator('html')).toHaveAttribute('dir',lang==='ar'?'rtl':'ltr');
 await page.getByRole('button',{name:new RegExp(c.assistant.smart.goals.heat.title)}).click();await expect(page.getByRole('radio')).toHaveCount(3);
 await page.locator('.smart-advanced > summary').click();await expect(page.getByRole('combobox',{name:c.development.operation,exact:true})).toBeVisible();expect(requests).toHaveLength(0);
});

test('consent persists across new chat and refresh, withdrawal blocks send and retry',async({page})=>{
 const requests=await prepare(page);await page.goto('/lab?assistant=chat');await expect(page.locator('.assistant-welcome')).toBeVisible();expect(requests).toHaveLength(0);
 await agree(page);await expect(page.locator('.assistant-composer')).toBeVisible();await expect(page.locator('.assistant-composer input[type=checkbox]')).toHaveCount(0);
 await page.getByLabel('Your message',{exact:true}).fill('A private culinary request');await page.getByRole('button',{name:'Send',exact:true}).click();await expect(page.getByTestId('recipe-proposal')).toBeVisible();
 await page.getByRole('button',{name:'New Chat',exact:true}).click();await expect(page.locator('.assistant-first-use')).toHaveCount(0);await page.reload();await expect(page.locator('.assistant-welcome')).toBeVisible();await expect(page.locator('.assistant-first-use')).toHaveCount(0);
 await page.screenshot({path:root+'/clean-conversation.png'});
 await page.locator('.assistant-privacy > summary').click();await page.getByRole('button',{name:'Withdraw AI consent',exact:true}).click();await expect(page.locator('.assistant-welcome')).toBeVisible();
 expect(requests).toHaveLength(1);await page.reload();await expect(page.locator('.assistant-welcome')).toBeVisible();expect(requests).toHaveLength(1);
 const records=await page.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('saucelab.ai-consent.')).map(k=>localStorage.getItem(k)));
 expect(records.join('')).not.toContain('A private culinary request');
});

test('four goals and custom requests reuse validation, calculated comparison and confirmed additive undo',async({page})=>{
 test.setTimeout(90_000);const requests=await prepare(page);await page.goto('/lab');await page.locator('.lab-toolbar-optimize').click();await agree(page);
 for(const [goal,expected] of [['balance','balance'],['cream','creamier'],['heat','increaseHeat']]as const){
  await page.locator(`.smart-goal-${goal}`).click();if(goal==='heat')await page.getByRole('radio',{name:'More spicy',exact:true}).check();await page.locator('.smart-custom textarea').fill('Improve it for burgers.');
  await page.getByRole('button',{name:'Optimize with SauceLab AI',exact:true}).click();await expect(page.locator('.smart-comparison').last()).toBeVisible();
  expect(requests.at(-1)!.development!.goal).toBe(expected);expect(requests.at(-1)!.message).toContain('Improve it for burgers.');expect(requests.at(-1)!.entries).toEqual(base);expect(requests.at(-1)!.prices).toEqual([]);
  const calculated=analyzeMixture({entries:[{...base[0]!,grams:goal==='heat'?20:80},{...base[1]!,grams:goal==='heat'?70:10},{...base[2]!,grams:10}]});
  await expect(page.locator('[data-smart-metric=creaminess] [role=meter]').last()).toHaveAttribute('aria-valuenow',String(calculated.sensory.creaminess.score));
  if(goal==='balance'){const card=page.getByTestId('recipe-proposal').last();await card.locator('.smart-preview').first().click();await card.getByRole('button',{name:'Compare with Current Recipe',exact:true}).click();await expect(card.getByRole('table',{name:'Current recipe and proposal',exact:true})).toBeVisible();await card.getByRole('button',{name:'Compare with Current Recipe',exact:true}).click();await card.locator('.smart-preview').first().click();}
  if(goal==='balance'){await page.getByRole('button',{name:'Apply Optimized Recipe',exact:true}).last().click();await expect(page.locator('.assistant-confirm')).toBeVisible();await page.locator('.assistant-confirm').getByRole('button',{name:'Cancel',exact:true}).click();}
  await expect(page.getByTestId('mixture-total')).toHaveText('100g');await page.getByRole('button',{name:'Keep Current Recipe',exact:true}).last().click();await page.keyboard.press('Escape');await page.locator('.lab-toolbar-optimize').click();
 }
 await page.locator('.smart-goal-cost').click();await expect(page.getByRole('button',{name:'Optimize with SauceLab AI',exact:true})).toBeDisabled();await expect(page.locator('.smart-cost-note')).toContainText('Costs are incomplete');
 const count=requests.length;await page.locator('.smart-cost-note > button').click();await expect(page.locator('.premium-cost')).toBeVisible();expect(requests).toHaveLength(count);
 for(const [id,price]of [['mayonnaise','10'],['hot-chili','5'],['ketchup','2']])await enterQuote(page,'progress-product:'+id,price!,'380','USD');
 await page.keyboard.press('Escape');await page.locator('.lab-toolbar-optimize').click();await expect(page.getByRole('button',{name:'Optimize with SauceLab AI',exact:true})).toBeDisabled();
 await page.locator('.smart-cost-note input[type=checkbox]').check();await page.getByRole('button',{name:'Optimize with SauceLab AI',exact:true}).click();await expect(page.locator('.smart-comparison').last()).toBeVisible();
 expect(requests.at(-1)!.prices).toHaveLength(3);expect(requests.at(-1)!.sharePurchaseData).toBe(true);expect(requests.at(-1)!.development!.goal).toBe('reduceCost');await page.screenshot({path:`${root}/comparison.png`});
 await page.keyboard.press('Escape');await page.locator('.lab-toolbar-optimize').click();await page.locator('.smart-goal-cream').click();await page.locator('.smart-advanced > summary').click();await page.getByRole('combobox',{name:'Operation',exact:true}).selectOption('additive');
 await page.getByRole('button',{name:'Optimize with SauceLab AI',exact:true}).click();await expect(page.locator('.smart-comparison').last()).toBeVisible();expect(requests.at(-1)!.development!.operation).toBe('additive');
 await page.getByRole('button',{name:'Apply Optimized Recipe',exact:true}).last().click();await expect(page.getByRole('dialog').last()).toContainText('add');await page.getByRole('button',{name:'Cancel',exact:true}).last().click();await expect(page.getByTestId('mixture-total')).toHaveText('100g');
 await page.getByRole('button',{name:'Apply Optimized Recipe',exact:true}).last().click();await page.locator('.assistant-confirm button').last().click();await expect(page.getByTestId('mixture-total')).toHaveText('130g');
 await page.getByRole('button',{name:'Undo',exact:true}).click();await expect(page.getByTestId('mixture-total')).toHaveText('100g');await page.getByRole('button',{name:'Redo',exact:true}).click();await expect(page.getByTestId('mixture-total')).toHaveText('130g');
});

test('cross-tab withdrawal clears retry without blocking the composer',async({page})=>{
 const requests=await prepare(page);await page.route('**/api/ai/chat',route=>{requests.push(route.request().postDataJSON());return route.fulfill({status:503,json:{error:{code:'AI_BUSY'}}});});await page.goto('/lab?assistant=chat');
 await page.getByLabel('Your message',{exact:true}).fill('Intentional request');await page.locator('.assistant-send').click();await expect(page.getByRole('button',{name:'Retry',exact:true})).toBeVisible();
 const other=await page.context().newPage();await other.goto('/');await other.evaluate(()=>{const key='saucelab.ai-consent.v1.guest';const record=JSON.parse(localStorage.getItem(key)!);localStorage.setItem(key,JSON.stringify({...record,accepted:false}));});
 await expect(page.getByRole('button',{name:'Retry',exact:true})).toHaveCount(0);await expect(page.locator('.assistant-welcome')).toBeVisible();await expect(page.getByLabel('Your message',{exact:true})).toBeEnabled();expect(requests).toHaveLength(1);await other.close();
});

test('blocked storage permits intentional submission but never sends on refresh',async({page})=>{
 const requests=await prepare(page);await page.goto('/lab?assistant=chat');await page.evaluate(()=>{Storage.prototype.setItem=function(){throw new Error('isolated storage failure');};});
 await expect(page.getByLabel('Your message',{exact:true})).toBeEnabled();expect(requests).toHaveLength(0);await page.getByLabel('Your message',{exact:true}).fill('Intentional request');await page.locator('.assistant-send').click();await expect(page.getByTestId('recipe-proposal')).toBeVisible();expect(requests[0]!.externalProcessingConsent).toBe(true);
 await page.reload();await expect(page.locator('.assistant-welcome')).toBeVisible();expect(requests).toHaveLength(1);expect(await page.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('saucelab.ai-consent.')))).toHaveLength(0);
});

for(const lang of ['en','ar','tr'])test(`signed-in nonblocking composer and inline approval in ${lang}`,async({page})=>{
 const requests=await prepare(page,lang),c=copy(lang);
 await page.route('**/api/auth/me',route=>route.fulfill({json:{data:{user:{id:'inline-'+lang,name:'Isolated user',email:'test@example.invalid',accountType:'personal',preferredLanguage:lang,restaurant:null,emailVerified:true,emailVerifiedAt:'2026-12-12T10:00:00.000Z'},csrfToken:'a'.repeat(43)}}}));
 await page.goto('/lab?assistant=chat');await expect(page.locator('.assistant-welcome')).toBeVisible();await expect(page.locator('.assistant-first-use')).toHaveCount(0);await expect(page.getByRole('button',{name:c.assistant.smart.continue,exact:true})).toHaveCount(0);
 const input=page.getByLabel(c.assistant.messageLabel,{exact:true});await expect(input).toBeEnabled();await expect(page.locator('.assistant-inline-disclosure')).toContainText('Google Gemini');expect(requests).toHaveLength(0);
 await page.setViewportSize({width:390,height:844});await page.screenshot({path:`${root}/inline-signed-${lang}-390.png`});
 await input.fill('Isolated culinary request');await page.locator('.assistant-send').click();await expect(page.getByTestId('recipe-proposal')).toBeVisible();expect(requests[0]!.externalProcessingConsent).toBe(true);expect(requests[0]!.prices).toEqual([]);
});

test('guest and accounts record separate approval only on intentional submissions',async({page})=>{
 const requests=await prepare(page);await page.goto('/lab?assistant=chat');
 for(const id of ['guest','account-a','account-b']){
  if(id!=='guest'){await page.route('**/api/auth/me',route=>route.fulfill({json:{data:{user:{id,name:'Isolated user',email:'test@example.invalid',accountType:'personal',preferredLanguage:'en',restaurant:null,emailVerified:true,emailVerifiedAt:'2026-12-12T10:00:00.000Z'},csrfToken:'a'.repeat(43)}}}));await page.reload();}
  await expect(page.locator('.assistant-welcome')).toBeVisible();await expect(page.getByLabel('Your message',{exact:true})).toBeEnabled();
  const key='saucelab.ai-consent.v1.'+(id==='guest'?'guest':'account:'+id);expect(await page.evaluate(k=>localStorage.getItem(k),key)).toBeNull();
  await page.getByLabel('Your message',{exact:true}).fill('Isolated '+id);await page.locator('.assistant-send').click();await expect(page.getByTestId('recipe-proposal')).toBeVisible();expect(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)!).accepted,key)).toBe(true);
 }
 expect(requests).toHaveLength(3);await page.evaluate(()=>{const key='saucelab.ai-consent.v1.account:account-b';const record=JSON.parse(localStorage.getItem(key)!);localStorage.setItem(key,JSON.stringify({...record,version:'outdated'}));});await page.reload();await expect(page.locator('.assistant-welcome')).toBeVisible();expect(requests).toHaveLength(3);
});
