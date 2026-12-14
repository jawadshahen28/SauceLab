import {test,expect} from '@playwright/test';
import {createDraft,addIngredient,serializeMixture,type AssistantRequest} from '@saucelab/shared';
import {installAssistantReadFixtures} from './helpers/assistant-consent.js';
test('72 g optimization retry keeps the exact request and applies once after confirmation',async({page})=>{
 await installAssistantReadFixtures(page);
 const entries=[{ingredientId:'mayonnaise',sourceType:'progress-product' as const,grams:36},{ingredientId:'hot-chili',sourceType:'progress-product' as const,grams:24},{ingredientId:'ketchup',sourceType:'progress-product' as const,grams:12}];let draft=createDraft();for(const entry of entries)draft=addIngredient(draft,entry);
 await page.addInitScript(saved=>localStorage.setItem('saucelab.lab.v1.guest',saved),serializeMixture({past:[],present:draft,future:[]}));
 await page.route('**/api/ai/status',r=>r.fulfill({json:{data:{configured:true,provider:'isolated-fixture'}}}));
 const requests:AssistantRequest[]=[];
 await page.route('**/api/ai/chat',async route=>{requests.push(route.request().postDataJSON());if(requests.length===1)return route.fulfill({status:503,json:{error:{code:'AI_INVALID_RESPONSE'}}});await new Promise(resolve=>setTimeout(resolve,300));return route.fulfill({json:{data:{message:'Isolated optimized fixture.',proposals:[{id:'retry-fixture',name:'Fixture',description:'Untested fixture.',operation:'new-batch',entries:entries.map((e,i)=>({...e,grams:[48,16,8][i]})),totalGrams:72,steps:['Weigh and combine.']}]}}});});
 await page.goto('/lab');await page.locator('.lab-toolbar-optimize').click();await page.locator('.smart-goal-cream').click();await page.getByRole('button',{name:'Optimize with SauceLab AI',exact:true}).click();
 const retry=page.getByRole('button',{name:'Retry',exact:true});await expect(retry).toBeVisible();await retry.evaluate(button=>{(button as HTMLButtonElement).click();(button as HTMLButtonElement).click();});
 await expect(page.locator('.smart-comparison')).toBeVisible();expect(requests).toHaveLength(2);expect(requests[1]).toEqual(requests[0]);expect(requests[0]!.development?.targetGrams).toBe(72);expect(requests[0]!.development?.goal).toBe('creamier');await expect(page.locator('.assistant-message.is-user')).toHaveCount(1);
 await page.getByRole('button',{name:'Apply Optimized Recipe',exact:true}).click();await expect(page.locator('.assistant-confirm')).toBeVisible();await page.locator('.assistant-confirm button').last().click();
 await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem('saucelab.lab.v1.guest')!).present.entries[0]?.grams)).toBe(48);
 await expect(page.getByTestId('mixture-total')).toHaveText('72g');await page.getByRole('button',{name:'Undo',exact:true}).click();await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem('saucelab.lab.v1.guest')!).present.entries[0]?.grams)).toBe(36);
 expect(requests).toHaveLength(2);
});
