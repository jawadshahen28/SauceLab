import { isDeepStrictEqual } from 'node:util';
import { seedProducts } from '@saucelab/shared';
import { ProductModel } from '../models/Product.js';
import { databaseStatus } from '../config/database.js';

type MigrationFields = Pick<(typeof seedProducts)[number], 'ingredients' | 'ingredientLabels' | 'nutritionData'>;

export interface ProductDataMigrationReport {
  mode: 'dry-run' | 'applied';
  counts: { approved: number; wouldUpdate: number; updated: number; unchanged: number };
  products: { id: string; status: 'would-update' | 'updated' | 'unchanged'; fields: string[]; proposed: MigrationFields | null }[];
}

function dataFields(productId: string): MigrationFields {
  const product = seedProducts.find((candidate) => candidate.id === productId);
  if (!product) throw new Error('Product data migration contains an unknown approved identity');
  return {
    ingredients: product.ingredients,
    ingredientLabels: product.ingredientLabels,
    nutritionData: product.nutritionData
  };
}

function changedFields(current: Record<string, unknown>, desired: MigrationFields) {
  return (Object.keys(desired) as (keyof MigrationFields)[])
    .filter((key) => !isDeepStrictEqual(current[key], desired[key]));
}

export async function migrateProductData(apply = false): Promise<ProductDataMigrationReport> {
  if (databaseStatus() !== 'connected') throw new Error('Database is unavailable');

  const ids = seedProducts.map((product) => product.id);
  if (ids.length !== 10 || new Set(ids).size !== 10) throw new Error('Expected exactly ten unique approved product identities');
  const records = await ProductModel.find({ productId: { $in: ids } })
    .select({ productId: 1, ingredients: 1, ingredientLabels: 1, nutritionData: 1 })
    .lean();
  const byId = new Map(records.map((record) => [record.productId, record]));
  if (byId.size !== ids.length || ids.some((id) => !byId.has(id))) {
    throw new Error('All ten approved product records must exist before migration');
  }

  const plans = ids.map((id) => {
    const record = byId.get(id)!;
    const fields = dataFields(id);
    return { id, fields, changed: changedFields(record as unknown as Record<string, unknown>, fields) };
  });
  const wouldUpdate = plans.filter((plan) => plan.changed.length > 0).length;
  const products: ProductDataMigrationReport['products'] = [];

  for (const plan of plans) {
    if (!plan.changed.length) {
      products.push({ id: plan.id, status: 'unchanged', fields: [], proposed: null });
      continue;
    }
    if (!apply) {
      products.push({ id: plan.id, status: 'would-update', fields: plan.changed, proposed: plan.fields });
      continue;
    }
    const result = await ProductModel.collection.updateOne(
      { productId: plan.id },
      { $set: { ...plan.fields, updatedAt: new Date() } }
    );
    if (result.matchedCount !== 1) throw new Error('A product changed during migration; rerun the dry-run preview');
    products.push({ id: plan.id, status: 'updated', fields: plan.changed, proposed: null });
  }

  return {
    mode: apply ? 'applied' : 'dry-run',
    counts: {
      approved: ids.length,
      wouldUpdate,
      updated: apply ? wouldUpdate : 0,
      unchanged: ids.length - wouldUpdate
    },
    products
  };
}
