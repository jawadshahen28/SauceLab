import { z } from 'zod';
import { experimentWebSchema, localizedText, stableId, sensorySchema, phSchema, colorMeasurementSchema, nutritionSchema, priceSchema, sourceSchema, restaurantSchema } from '@saucelab/shared';

const nullableText = z.string().max(8000).nullable();
export const componentSchema = z.object({ kind: z.enum(['product', 'ingredient']), id: stableId, grams: z.number().finite().positive() }).strict();
export const componentsSchema = z.array(componentSchema).min(1).max(100).refine((items) => new Set(items.map((item) => `${item.kind}:${item.id}`)).size === items.length, 'Duplicate ingredient references');
export const ingredientSchema = z.object({
  ingredientId: stableId, names: localizedText, category: z.enum(['spice', 'extra-ingredient']), imagePath: z.string().regex(/^\/assets\/[a-zA-Z0-9/_-]+\.(webp|png|jpg)$/).nullable(),
  unit: z.literal('g'), availabilityStatus: z.enum(['proposed', 'active', 'unavailable']), verificationStatus: z.enum(['unverified', 'verified']),
  sensoryProfile: sensorySchema.nullable(), nutrition: nutritionSchema.nullable(), allergens: z.array(z.string().min(1)).nullable(), price: priceSchema.nullable(), dataSources: z.array(sourceSchema)
}).strict().refine((item) => item.availabilityStatus !== 'active' || (item.verificationStatus === 'verified' && item.dataSources.length > 0), 'Active ingredients require verification and sources');

const userFieldsSchema = z.object({
  userId: stableId, name: z.string().trim().min(1).max(120), email: z.email().max(254).refine((email) => email === email.trim().toLowerCase()),
  passwordHash: z.string().min(20).max(1000), accountType: z.enum(['personal', 'restaurant']), preferredLanguage: z.enum(['en', 'ar', 'tr']),
  restaurant: restaurantSchema.nullable(),
  sessions: z.array(z.object({ hash: z.string().regex(/^[a-f0-9]{64}$/), expiresAt: z.date() }).strict()).max(5).default([]),
  emailVerified: z.boolean().default(false), emailVerifiedAt: z.date().nullable().default(null),
  pendingVerification: z.object({ hash: z.string().regex(/^[a-f0-9]{64}$/), expiresAt: z.date() }).strict().nullable().default(null),
  verificationChallenge: z.object({ id: z.uuid(), digest: z.string().regex(/^[a-f0-9]{64}$/), createdAt: z.date(), expiresAt: z.date(), resendAt: z.date(), attempts: z.number().int().min(0).max(5), consumedAt: z.date().nullable(), delivery: z.enum(['sending', 'sent', 'failed', 'uncertain']) }).strict().nullable().default(null),
  verificationLimits: z.object({ day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), sendAttempts: z.number().int().nonnegative(), failedAttempts: z.number().int().min(0).max(10) }).strict().nullable().default(null)
}).strict();
const validRestaurant = (user: { accountType: string; restaurant: unknown }) => user.accountType === 'restaurant' ? user.restaurant !== null : user.restaurant === null;
export const userSchema = userFieldsSchema.refine(validRestaurant, 'Restaurant accounts require business information');
export const userDocumentSchema = userFieldsSchema.partial({ passwordHash: true }).refine(validRestaurant, 'Restaurant accounts require business information');

export const predictionSchema = z.object({
  kind: z.literal('estimate'), capturedAt: z.iso.datetime(), flavor: sensorySchema.refine((value) => value.kind === 'estimate').nullable(),
  colorHex: z.string().regex(/^#[0-9a-fA-F]{6}$/).nullable(), texture: nullableText, source: z.string().min(1)
}).strict().refine((prediction) => !prediction.flavor || Date.parse(prediction.flavor.recordedAt) <= Date.parse(prediction.capturedAt), 'Flavor estimates must exist at prediction capture time');
export const recipeSchema = z.object({
  recipeId: stableId, ownerId: stableId.nullable(), name: z.union([z.string().trim().min(1).max(200), localizedText]), description: nullableText,
  scope: z.enum(['personal','restaurant']).default('personal'), favorite: z.boolean().default(false), localSupporting: z.boolean().default(false), origin: z.enum(['user-created', 'ai-generated', 'experiment-based']), testingStatus: z.enum(['untested', 'lab-tested']),
  components: componentsSchema, totalWeightGrams: z.number().finite().positive(), prediction: predictionSchema.nullable(),
  costEstimate: z.object({ amount: z.number().finite().nonnegative(), currency: z.string().regex(/^[A-Z]{3}$/), source: z.string().min(1), estimatedAt: z.iso.datetime() }).strict().nullable(),
  pairings: z.array(z.string().min(1)), preparation: z.array(z.string().min(1)), experimentIds: z.array(stableId), version: z.number().int().positive()
}).strict().refine((recipe) => Math.abs(recipe.totalWeightGrams - recipe.components.reduce((total, item) => total + item.grams, 0)) < 0.000001, 'Total must equal ingredient quantities')
  .refine((recipe) => (recipe.testingStatus !== 'lab-tested' && recipe.origin !== 'experiment-based') || recipe.experimentIds.length > 0, 'Experimental evidence references are required');

export const experimentSchema = z.object({
  web: experimentWebSchema.nullable().optional(), experimentId: stableId, name: z.string().trim().min(1).max(200), description: nullableText, performedAt: z.iso.datetime().nullable(),
  components: z.array(componentSchema).max(100).refine(items=>new Set(items.map(i=>i.kind+':'+i.id)).size===items.length), procedure: z.array(z.string().min(1)), media: z.array(z.string().min(1)), images: z.array(z.string().min(1)),
  prediction: predictionSchema.nullable(),
  actualResults: z.object({ colorObservation: nullableText, textureObservation: nullableText, measuredPh: phSchema.nullable(), colorMeasurement: colorMeasurementSchema.nullable(),
    physicalMeasurements: z.array(z.object({ name: z.string().min(1), value: z.number().finite(), unit: z.string().min(1), method: z.string().min(1), measuredAt: z.iso.datetime() }).strict()), notes: nullableText }).strict(),
  sensoryEvaluations: z.array(z.object({ participantCode: stableId, ratings: sensorySchema.refine((value) => value.kind === 'human-rating'), texture: nullableText, overallAcceptance: z.number().min(0).max(10).nullable() }).strict()),
  participantCount: z.number().int().nonnegative(), verificationStatus: z.enum(['unverified', 'reviewed', 'verified']), dataSources: z.array(sourceSchema), notes: nullableText
}).strict().refine(experiment=>experiment.components.length>0||Boolean(experiment.web&&experiment.verificationStatus!=='verified'),'Scientific evidence requires ingredients').refine(experiment=>Boolean(experiment.web&&experiment.verificationStatus!=='verified')||(experiment.performedAt!==null&&experiment.procedure.length>0),'Legacy evidence requires a date and procedure').refine((experiment) => experiment.participantCount === new Set(experiment.sensoryEvaluations.map((entry) => entry.participantCode)).size && experiment.participantCount === experiment.sensoryEvaluations.length, 'Participant count must match distinct anonymous evaluations')
  .refine((experiment) => !experiment.prediction || Date.parse(experiment.prediction.capturedAt) <= Date.parse(experiment.performedAt ?? ''), 'Predictions must be captured before testing')
  .refine((experiment) => experiment.verificationStatus !== 'verified' || (experiment.dataSources.length > 0 && Boolean(experiment.actualResults.colorObservation || experiment.actualResults.textureObservation || experiment.actualResults.measuredPh || experiment.actualResults.colorMeasurement || experiment.actualResults.physicalMeasurements.length || experiment.sensoryEvaluations.length)), 'Verified experiments require sources and recorded actual evidence');

export type IngredientRecord = z.infer<typeof ingredientSchema>;
export type UserRecord = z.infer<typeof userSchema>;
export type RecipeRecord = z.infer<typeof recipeSchema>;
export type ExperimentRecord = z.infer<typeof experimentSchema>;
