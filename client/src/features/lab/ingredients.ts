import type { Product, IngredientSourceType } from '@saucelab/shared';
import { productSwatches, proposedSupportingIngredients, type SupportingName } from '@saucelab/shared';
export { proposedSupportingIngredients, type SupportingName } from '@saucelab/shared';
export interface LabIngredient { id: string; key: string; sourceType: IngredientSourceType; category: string; illustrativeColor: string; product?: Product; nameKey?: SupportingName; proposed: boolean }
// Editorial visual swatches only: no measured color, flavor or physical data.
export function labIngredients(products: readonly Product[], supporting = proposedSupportingIngredients): LabIngredient[] {
  return [...products.filter((product)=>product.isActive).map((product)=>({id:product.id,key:`progress-product:${product.id}`,sourceType:'progress-product' as const,category:product.category,illustrativeColor:productSwatches[product.id]??'#bd9864',product,proposed:false})),...supporting.map((item)=>({...item,key:`supporting-ingredient:${item.id}`,sourceType:'supporting-ingredient' as const,proposed:true}))];
}
