import mongoose, { Schema } from 'mongoose';
import { productSchema, productCategories, type Product } from '@saucelab/shared';
import { modelOptions, validateDocument } from './validation.js';

export type ProductRecord = Omit<Product, 'id'> & { productId: string };
const text = new Schema({ en: { type: String, required: true }, ar: { type: String, required: true }, tr: { type: String, required: true } }, { _id: false });
const schema = new Schema<ProductRecord>({
  productId: { type: String, required: true, unique: true, immutable: true }, slug: { type: String, required: true, unique: true },
  brand: { type: String, required: true, enum: ['Progress'] }, catalogOrder: { type: Number, required: true }, isActive: { type: Boolean, required: true },
  names: { type: text, required: true }, descriptions: { type: text, required: true }, suggestedUses: { type: text, required: true },
  category: { type: String, enum: productCategories, required: true }, categories: { type: [String], enum: productCategories, required: true }, netWeightGrams: { type: Number, required: true, min: 0.001 },
  images: { type: Schema.Types.Mixed, required: true }, pairings: { type: [String], required: true }, verification: { type: Schema.Types.Mixed, required: true }, dataSources: { type: Schema.Types.Mixed, required: true },
  ingredients: { type: [String], default: null }, ingredientLabels: { type: Schema.Types.Mixed, default: undefined },
  nutrition: { type: Schema.Types.Mixed, default: null }, nutritionData: { type: Schema.Types.Mixed, default: null }, allergens: { type: [String], default: null },
  sensoryProfile: { type: Schema.Types.Mixed, default: null }, measuredPh: { type: Schema.Types.Mixed, default: null }, colorMeasurement: { type: Schema.Types.Mixed, default: null }, textureObservations: { type: Schema.Types.Mixed, default: null }, price: { type: Schema.Types.Mixed, default: null }
}, { ...modelOptions, collection: 'products' });
schema.index({ isActive: 1, catalogOrder: 1 });
schema.index({ categories: 1, isActive: 1 });
validateDocument(schema, productSchema, ({ productId, ...value }) => ({ ...value, id: productId }));
export const ProductModel = mongoose.model<ProductRecord>('Product', schema);

export function publicProduct(record: ProductRecord): Product {
  // Whitelist the public contract; never serialize MongoDB documents directly.
  const { productId, ...value } = record;
  const candidate = { ...value, id: productId } as Record<string, unknown>;
  delete candidate._id; delete candidate.__v; delete candidate.createdAt; delete candidate.updatedAt;
  return productSchema.parse(candidate);
}
