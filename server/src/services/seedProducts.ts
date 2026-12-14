import { seedProducts, productSchema } from '@saucelab/shared';
import { ProductModel } from '../models/Product.js';
import { IngredientModel } from '../models/Ingredient.js';
import { UserModel } from '../models/User.js';
import { RecipeModel } from '../models/Recipe.js';
import { ExperimentModel } from '../models/Experiment.js';
import { databaseStatus } from '../config/database.js';

export async function seedApprovedProducts() {
  if (databaseStatus() !== 'connected') throw new Error('Database is unavailable');
  await Promise.all([ProductModel.createIndexes(), IngredientModel.createIndexes(), UserModel.createIndexes(), RecipeModel.createIndexes(), ExperimentModel.createIndexes()]);
  let inserted = 0;
  for (const candidate of seedProducts) {
    const product = productSchema.parse(candidate);
    const { id, ...fields } = product;
    const record = { ...fields, productId: id };
    await new ProductModel(record).validate();
    const now = new Date();
    // Insert-only is intentional: never replace existing verified values with seed nulls.
    const result = await ProductModel.collection.updateOne({ productId: id }, { $setOnInsert: { ...record, createdAt: now, updatedAt: now } }, { upsert: true });
    inserted += result.upsertedCount;
  }
  const approvedCount = await ProductModel.countDocuments({ productId: { $in: seedProducts.map((product) => product.id) } });
  return { inserted, existing: seedProducts.length - inserted, approvedCount };
}
