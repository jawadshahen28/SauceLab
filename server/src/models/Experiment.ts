import { proposedSupportingIngredients } from '@saucelab/shared';
import { randomUUID } from 'node:crypto';
import mongoose, { Schema } from 'mongoose';
import { experimentSchema, type ExperimentRecord } from '../validators/records.js';
import { modelOptions, validateDocument } from './validation.js';
import { invalidComponentReference } from './references.js';

const schema = new Schema<ExperimentRecord>({
  web: { type: Schema.Types.Mixed, default: null },
  experimentId: { type: String, default: () => randomUUID(), unique: true, immutable: true }, name: { type: String, required: true }, description: { type: String, default: null }, performedAt: { type: String, default: null },
  components: { type: Schema.Types.Mixed, required: true }, procedure: { type: [String], required: true }, media: { type: [String], default: [] }, images: { type: [String], default: [] },
  prediction: { type: Schema.Types.Mixed, default: null }, actualResults: { type: Schema.Types.Mixed, required: true }, sensoryEvaluations: { type: Schema.Types.Mixed, default: [] }, participantCount: { type: Number, default: 0 },
  verificationStatus: { type: String, default: 'unverified', enum: ['unverified', 'reviewed', 'verified'] }, dataSources: { type: Schema.Types.Mixed, default: [] }, notes: { type: String, default: null }
}, { ...modelOptions, optimisticConcurrency:true, collection: 'experiments' });
schema.index({ verificationStatus: 1, performedAt: -1 });
schema.index({'web.publication':1,'web.featured':-1,performedAt:-1});
schema.index({ 'components.id': 1 });
validateDocument(schema, experimentSchema);
schema.pre('validate', async function () {
  if (this.components?.length && await invalidComponentReference(this.components.filter(c=>!(this.web && this.verificationStatus !== 'verified' && c.kind==='ingredient' && proposedSupportingIngredients.some(i=>i.id===c.id))), false)) this.invalidate('components', 'Ingredient references must exist in the database');
});
schema.pre('save', async function () {
  if (!this.isNew && this.isModified()) {
    const previous = await mongoose.connection.db?.collection('experiments').findOne({ experimentId: this.experimentId }, { projection: { verificationStatus: 1 } });
    if (previous?.verificationStatus === 'verified') throw new Error('Verified evidence is immutable; record a corrected experiment with a new ID');
  }
});
export const ExperimentModel = mongoose.model<ExperimentRecord>('Experiment', schema);
