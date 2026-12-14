import { proposedSupportingIngredients } from '@saucelab/shared';
import { randomUUID } from 'node:crypto';
import mongoose, { Schema } from 'mongoose';
import { recipeSchema, type RecipeRecord } from '../validators/records.js';
import { modelOptions, validateDocument } from './validation.js';
import { invalidComponentReference, sameComponents } from './references.js';
import { UserModel } from './User.js';
import { ExperimentModel } from './Experiment.js';

const schema = new Schema<RecipeRecord>({
  scope: { type: String, enum: ['personal','restaurant'], default: 'personal' }, favorite: { type: Boolean, default: false }, localSupporting: { type: Boolean, default: false },
  recipeId: { type: String, default: () => randomUUID(), unique: true, immutable: true }, ownerId: { type: String, default: null }, name: { type: Schema.Types.Mixed, required: true }, description: { type: String, default: null },
  origin: { type: String, required: true, enum: ['user-created', 'ai-generated', 'experiment-based'] }, testingStatus: { type: String, default: 'untested', enum: ['untested', 'lab-tested'] },
  components: { type: Schema.Types.Mixed, required: true }, totalWeightGrams: { type: Number, required: true }, prediction: { type: Schema.Types.Mixed, default: null }, costEstimate: { type: Schema.Types.Mixed, default: null },
  pairings: { type: [String], default: [] }, preparation: { type: [String], default: [] }, experimentIds: { type: [String], default: [] }, version: { type: Number, default: 1 }
}, { ...modelOptions, collection: 'recipes' });
schema.index({ ownerId: 1, updatedAt: -1 });
schema.index({ testingStatus: 1, origin: 1 });
schema.index({ 'components.id': 1 });
schema.pre('validate', function () {
  this.totalWeightGrams = this.components?.reduce((total, component) => total + component.grams, 0) ?? 0;
});
validateDocument(schema, recipeSchema);
schema.pre('validate', async function () {
  if (await invalidComponentReference((this.components ?? []).filter(c => !(this.localSupporting && c.kind === 'ingredient' && proposedSupportingIngredients.some(i => i.id === c.id))), true)) { this.invalidate('components', 'References must identify active catalog products or verified active ingredients'); return; }
  if (this.ownerId && !await UserModel.exists({ userId: this.ownerId }).maxTimeMS(2000)) this.invalidate('ownerId', 'Owner does not exist');
  const experiments = await ExperimentModel.find({ experimentId: { $in: this.experimentIds } }).maxTimeMS(2000).lean();
  if (experiments.length !== new Set(this.experimentIds).size) this.invalidate('experimentIds', 'Referenced experiments must exist');
  if (this.testingStatus === 'lab-tested' && !experiments.some((experiment) => experiment.verificationStatus === 'verified' && sameComponents(experiment.components, this.components))) this.invalidate('testingStatus', 'Lab-tested status requires a verified experiment with identical ingredients and gram quantities');
});
export const RecipeModel = mongoose.model<RecipeRecord>('Recipe', schema);
