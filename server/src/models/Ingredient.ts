import mongoose, { Schema } from 'mongoose';
import { ingredientSchema, type IngredientRecord } from '../validators/records.js';
import { modelOptions, validateDocument } from './validation.js';

const schema = new Schema<IngredientRecord>({
  ingredientId: { type: String, required: true, unique: true, immutable: true }, names: { type: Schema.Types.Mixed, required: true },
  category: { type: String, required: true, enum: ['spice', 'extra-ingredient'] }, imagePath: { type: String, default: null }, unit: { type: String, default: 'g', enum: ['g'] },
  availabilityStatus: { type: String, default: 'proposed', enum: ['proposed', 'active', 'unavailable'] }, verificationStatus: { type: String, default: 'unverified', enum: ['unverified', 'verified'] },
  sensoryProfile: { type: Schema.Types.Mixed, default: null }, nutrition: { type: Schema.Types.Mixed, default: null }, allergens: { type: [String], default: null }, price: { type: Schema.Types.Mixed, default: null }, dataSources: { type: Schema.Types.Mixed, default: [] }
}, { ...modelOptions, collection: 'ingredients' });
schema.index({ category: 1, availabilityStatus: 1 });
validateDocument(schema, ingredientSchema);
export const IngredientModel = mongoose.model<IngredientRecord>('Ingredient', schema);
