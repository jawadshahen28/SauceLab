import {grantAssistantConsent,installAssistantReadFixtures} from './helpers/assistant-consent.js';
import {test,expect,type Page} from '@playwright/test';
import {readFileSync,mkdirSync} from 'node:fs';
import {addIngredient,createDraft,serializeMixture} from '@saucelab/shared';
import {fixtureProposal} from './fixtures/assistant.js';
const evidence='test-results/assistant-0121';mkdirSync(evidence,{recursive:true});
test.use({viewport:{width:1440,height:900},reducedMotion:'reduce'});
const copy=(language:string)=>JSON.parse(readFileSync(`client/src/locales/${language}/translation.json`,'utf8'));
async function prepare(page:Page,language='en',approve=true){
 await page.route('**/api/ai/status',r=>r.fulfill({json:{data:{configured:true,provider:'isolated-ui-test'}}}));
 await page.route('**/api/ai/chat',r=>r.fulfill({json:{data:{message:'Letâ€™s develop a sauce together. This is an isolated UI fixture.',proposals:[]}}}));
 await page.addInitScript(l=>localStorage.setItem('saucelab.language',l),language);await page.goto('/lab');
 const c=copy(language),trigger=page.getByRole('button',{name:c.assistant.chat,exact:true});await trigger.scrollIntoViewIfNeeded();const before=await page.locator('.mixing-bowl').boundingBox();await trigger.click();await expect(page.locator('.assistant-header-status')).toContainText(c.assistant.polish.status.ready);expect(await page.locator('.mixing-bowl').boundingBox()).toEqual(before);if(approve)await grantAssistantConsent(page,language);return c;
}
for(const language of ['en','ar','tr'])test(`welcome, status, context, keyboard and responsive drawer in ${language}`,async({page})=>{
 const c=await prepare(page,language);await expect(page.locator('.assistant-starters button')).toHaveCount(4);await expect(page.locator('.assistant-welcome')).toBeVisible();await expect(page.locator('.assistant-tools-panel')).toBeHidden();await expect(page.locator('.assistant-drawer')).toHaveJSProperty('offsetWidth',464);
 await page.locator('.assistant-mixture summary').click();await expect(page.locator('.assistant-mixture')).toContainText(c.assistant.polish.emptyMixture);await page.locator('.assistant-mixture summary').click();
 if(language!=='tr')await page.screenshot({path:`${evidence}/empty-${language}.png`});
 await page.setViewportSize({width:390,height:844});await expect(page.locator('.assistant-drawer')).toHaveJSProperty('offsetWidth',390);await expect(page.locator('html')).toHaveAttribute('dir',language==='ar'?'rtl':'ltr');await page.screenshot({path:`${evidence}/mobile-${language}.png`});
 const textarea=page.getByLabel(c.assistant.messageLabel,{exact:true});await textarea.fill('First line');await textarea.press('Shift+Enter');await textarea.type('Second line');await expect(textarea).toHaveValue('First line\nSecond line');const height=await textarea.evaluate(e=>e.clientHeight);expect(height).toBeGreaterThan(45);
 await page.setViewportSize({width:390,height:540});await textarea.focus();const sendBox=(await page.getByRole('button',{name:c.assistant.send,exact:true}).boundingBox())!;expect(sendBox.y+sendBox.height).toBeLessThanOrEqual(540);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.getByRole('button',{name:c.assistant.newChat,exact:true}).focus();await page.keyboard.press('Shift+Tab');expect(await page.evaluate(()=>Boolean(document.activeElement?.closest('.assistant-drawer')))).toBe(true);await page.keyboard.press('Escape');await expect(page.getByRole('button',{name:c.assistant.chat,exact:true})).toBeFocused();
});
test('Enter, consent review, loading, active conversation and withdrawal retain the approved workflow',async({page})=>{
 let posts=0,release:()=>void=()=>{};const gate=new Promise<void>(resolve=>{release=resolve;});await prepare(page,'en',false);
 await page.route('**/api/ai/chat',async r=>{posts++;await gate;await r.fulfill({json:{data:{message:'A thoughtful sauce starts with your ingredients. This is an isolated UI fixture.',proposals:[]}}});});
 const input=page.getByLabel('Your message',{exact:true});await expect(input).toBeVisible();expect(posts).toBe(0);
 await expect(page.locator('.assistant-inline-disclosure')).toContainText('Google Gemini');await grantAssistantConsent(page);await expect(page.locator('.assistant-privacy')).toBeVisible();await expect(page.locator('.assistant-privacy .assistant-first-use')).toBeHidden();
 await input.fill('Help me create a sauce.');await input.press('Enter');await expect.poll(()=>posts).toBe(1);await expect(page.locator('.assistant-loading')).toBeVisible();await expect(page.locator('.assistant-welcome')).toHaveCount(0);await expect(page.locator('.assistant-starters')).toHaveCount(0);release();await expect(page.locator('.assistant-message.is-assistant')).toContainText('thoughtful sauce');
 await page.screenshot({path:`${evidence}/active-conversation.png`});await page.locator('.assistant-privacy > summary').click();await page.getByRole('button',{name:'Withdraw AI consent',exact:true}).click();await expect(page.getByRole('log').locator('article')).toHaveCount(0);await expect(input).toBeVisible();expect(posts).toBe(1);await expect(page.locator('.assistant-send')).toBeDisabled();
});
test('recipe thumbnails, analysis, comparison and replacement confirmation are preserved',async({page})=>{
 const draft=addIngredient(createDraft(),{ingredientId:'barbecue',sourceType:'progress-product',grams:7});await page.addInitScript(value=>localStorage.setItem('saucelab.lab.v1.guest',value),serializeMixture({past:[],present:draft,future:[]}));await prepare(page);
 await page.route('**/api/ai/chat',r=>r.fulfill({json:{data:{message:'An isolated, untested recipe proposal for visual verification.',proposals:[fixtureProposal]}}}));await grantAssistantConsent(page);await page.getByLabel('Your message',{exact:true}).fill('Create a recipe.');await page.locator('.assistant-send').click();
 await expect(page.locator('.assistant-recipe-ingredients img')).toHaveCount(4);await expect(page.getByTestId('recipe-proposal')).toContainText('100 g');await expect(page.locator('.assistant-recipe-summary')).toContainText('Prices unavailable');await page.screenshot({path:`${evidence}/recipe-proposal.png`});
 await page.getByRole('button',{name:'Compare with Current Recipe',exact:true}).click();await expect(page.getByRole('table',{name:'Current recipe and proposal',exact:true})).toContainText('Current');const original=await page.evaluate(()=>localStorage.getItem('saucelab.lab.v1.guest'));await page.getByRole('button',{name:'Apply Recipe to Lab',exact:true}).click();await page.getByRole('dialog',{name:'Replace the current mixture?',exact:true}).getByRole('button',{name:'Cancel',exact:true}).click();expect(await page.evaluate(()=>localStorage.getItem('saucelab.lab.v1.guest'))).toBe(original);
 await page.getByRole('button',{name:'Apply Recipe to Lab',exact:true}).click();await page.getByRole('button',{name:'Replace and pour',exact:true}).click();await expect(page.getByTestId('mixture-total')).toHaveText('100g');await expect(page.locator('.recipe-application-toast')).toContainText('Recipe applied');await page.getByRole('button',{name:'Undo',exact:true}).click();await expect(page.getByTestId('mixture-total')).toHaveText('7g');
});
test('planning controls remain contextual and unavailable provider status is honest',async({page})=>{
 await prepare(page);await page.getByRole('button',{name:'Planning & optimization',exact:true}).click();await expect(page.getByRole('region',{name:'Planning & optimization',exact:true})).toBeVisible();await page.getByText('Restaurant planning context',{exact:true}).click();await page.getByLabel('Target recipe budget',{exact:true}).fill('20');await expect(page.getByLabel('Share purchase prices and target budget with Gemini.',{exact:true})).not.toBeChecked();await page.getByRole('button',{name:'Close planning controls',exact:true}).click();await expect(page.locator('.assistant-tools-panel')).toBeHidden();await expect(page.locator('.assistant-tools-toggle')).toBeFocused();
 await page.keyboard.press('Escape');await page.route('**/api/ai/status',r=>r.fulfill({json:{data:{configured:false,provider:null}}}));await page.getByRole('button',{name:'Chat with SauceLab AI',exact:true}).click();await expect(page.locator('.assistant-header-status')).toContainText('Provider not configured');
});


test.beforeEach(async({page})=>{await installAssistantReadFixtures(page);});
