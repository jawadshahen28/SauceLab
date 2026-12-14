import mongoose from 'mongoose';
import { ProductModel } from './Product.js';
import { IngredientModel } from './Ingredient.js';

export interface Component { kind: 'product' | 'ingredient'; id: string; grams: number }
export async function invalidComponentReference(components: readonly Component[], activeOnly: boolean): Promise<boolean> {
  if (mongoose.connection.readyState !== 1) return true;
  for (const component of components) {
    const exists = component.kind === 'product'
      ? await ProductModel.exists({ productId: component.id, isActive: true }).maxTimeMS(2000)
      : await IngredientModel.exists({ ingredientId: component.id, ...(activeOnly ? { availabilityStatus: 'active', verificationStatus: 'verified' } : {}) }).maxTimeMS(2000);
    if (!exists) return true;
  }
  return false;
}
export function sameComponents(first: readonly Component[], second: readonly Component[]) {
  const ordered = (items: readonly Component[]) => [...items].sort((a, b) => `${a.kind}:${a.id}`.localeCompare(`${b.kind}:${b.id}`));
  const a = ordered(first), b = ordered(second);
  return a.length === b.length && a.every((value, index) => value.kind === b[index]?.kind && value.id === b[index]?.id && Math.abs(value.grams - (b[index]?.grams ?? 0)) < 0.000001);
}
