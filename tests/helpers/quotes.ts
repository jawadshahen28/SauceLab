import {expect,type Page} from '@playwright/test';
/** Enter a synthetic quote through the current serving calculator UI. */
export async function enterQuote(page:Page,key:string,price:string,weight='380',currency='USD'){
 const modal=page.locator('.premium-cost');const button=modal.getByRole('group',{name:'Purchase currency',exact:true}).getByRole('button',{name:new RegExp(currency)});
 if(await button.getAttribute('aria-pressed')!=='true'){await button.click();const confirm=modal.getByRole('button',{name:'Clear prices & switch',exact:true});if(await confirm.isVisible())await confirm.click();}
 const row=modal.locator(`[data-cost-ingredient="${key}"]`);await expect(row).toBeVisible();await row.locator('input').nth(0).fill(price);await row.locator('input').nth(1).fill(weight);await row.locator('select').selectOption('g');
}
