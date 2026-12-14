import { analyzeMixture, blankExperimentScores, tastingAverages, publicExperimentSchema, adminExperimentSchema, youtubeVideoId, proposedSupportingIngredients, experimentBowlCompatible, compositionFingerprint, MODEL_VERSION, PROFILE_VERSION, type ExperimentInput, type ExperimentWeb } from '@saucelab/shared';
import { ExperimentModel } from '../models/Experiment.js';
import { ProductModel } from '../models/Product.js';
import { IngredientModel } from '../models/Ingredient.js';
import { HttpError } from '../middleware/errors.js';
import {ExperimentMediaModel} from '../models/ExperimentMedia.js';
import {findVideo,mediaInfo} from './experimentMedia.js';
type Document = InstanceType<typeof ExperimentModel>;
export function adminExperiment(doc: Document) { return adminExperimentSchema.parse({ id: doc.experimentId, web: doc.web, immutable: doc.verificationStatus === 'verified', updatedAt: new Date(doc.get('updatedAt') as Date).toISOString() }); }
export function experimentMediaIds(input:ExperimentInput){return [input.videoMediaId,input.thumbnailMediaId].filter((id):id is string=>Boolean(id));}
export async function validateExperimentMedia(input:ExperimentInput){
 if(!input.videoMediaId)return;
 const video=await findVideo(input.videoMediaId);
 if(input.thumbnailMediaId&&!await ExperimentMediaModel.exists({mediaId:input.thumbnailMediaId,kind:'thumbnail',state:'ready'}))throw new HttpError(400,'MEDIA_NOT_FOUND','Thumbnail unavailable');
 input.durationSeconds=Math.max(1,Math.round(video.durationSeconds??0));input.poster=null;
}
export function localizedExperimentInput(input:ExperimentInput){
 const language=input.sourceLanguage??(['en','ar','tr'] as const).find(l=>input.title[l].trim())??'en';
 return {...input,sourceLanguage:language,team:input.team?.trim()||'SauceLab Team',title:{en:input.title.en||input.title[language],ar:input.title.ar||input.title[language],tr:input.title.tr||input.title[language]},description:{en:input.description.en||input.description[language],ar:input.description.ar||input.description[language],tr:input.description.tr||input.description[language]}};
}
export async function validateExperimentEntries(input: ExperimentInput) { const ids = input.entries.filter(e => e.sourceType === 'progress-product').map(e => e.ingredientId); const active = await ProductModel.find({ productId: { $in: ids }, isActive: true }).select('productId').maxTimeMS(3000); const extra = input.entries.filter(e => e.sourceType === 'supporting-ingredient' && !proposedSupportingIngredients.some(p => p.id === e.ingredientId)); const known = await IngredientModel.find({ ingredientId: { $in: extra.map(e => e.ingredientId) }, availabilityStatus: 'active', verificationStatus: 'verified' }).select('ingredientId').maxTimeMS(3000); if (new Set(active.map(p => p.productId)).size !== ids.length || known.length !== extra.length)
    throw new HttpError(400, 'UNKNOWN_EXPERIMENT_INGREDIENT', 'Unknown ingredient'); }
export function assignExperiment(doc: Document, input: ExperimentInput) { input=localizedExperimentInput(input); const previous = doc.web; const same = previous && JSON.stringify(previous.input.entries) === JSON.stringify(input.entries); const web: ExperimentWeb = {youtubeId:input.youtubeUrl?youtubeVideoId(input.youtubeUrl):null,metricScale:'0-10',metricDefinitionVersion:'saucelab-tasting-v1', input, publication: 'draft', featured: false, prediction: same ? previous?.prediction ?? null : null, version: (previous?.version ?? 0) + 1, publishedAt:previous?.publishedAt??null, reviewedAt: null }; doc.set({ name: input.title.en, description: input.description.en || null, performedAt: input.performedAt, components: input.entries.map(e => ({ kind: e.sourceType === 'progress-product' ? 'product' : 'ingredient', id: e.ingredientId, grams: e.grams })), procedure: input.preparation, media: [], images: [], prediction: null, actualResults: { colorObservation: null, textureObservation: null, measuredPh: null, colorMeasurement: null, physicalMeasurements: [], notes: input.evidenceNotes || null }, sensoryEvaluations: [], participantCount: 0, verificationStatus: 'unverified', dataSources: [], notes: null, web }); }
export function captureExperimentPrediction(doc: Document) { const web = doc.web; if (!web || !web.input.entries.length || web.publication !== 'draft' || web.input.evidence !== 'real' || web.input.tasters.some(t => Object.values(t.scores).some(n => n !== null)) || (web.input.performedAt && Date.parse(web.input.performedAt) <= Date.now()) || !experimentBowlCompatible(web.input.entries))
    throw new HttpError(409, 'PREDICTION_TIMING', 'Predictions must be captured prospectively before tasting'); const scores = blankExperimentScores(); const result = analyzeMixture({ entries: web.input.entries }); for (const [key, value] of Object.entries(result.sensory))
    scores[key as keyof typeof scores] = value.score; web.prediction = { capturedAt: new Date().toISOString(), modelVersion: MODEL_VERSION, profileVersion: PROFILE_VERSION, composition: compositionFingerprint(web.input.entries), scores }; web.version++; doc.markModified('web'); }
export async function publicExperiment(doc: Document) {
    const web = doc.web;
    if (!web)
        throw new HttpError(404, 'EXPERIMENT_NOT_FOUND', 'Experiment not found');
    const input = web.input;
    const products = await ProductModel.find({ isActive: true }).select('productId').maxTimeMS(3000);
    const available = new Set([...products.map(p => 'progress-product:' + p.productId), ...proposedSupportingIngredients.map(i => 'supporting-ingredient:' + i.id)]);
    let loadability: 'ready' | 'illustrative' | 'unsupported' | 'bowlLimit' | 'noRecipe' = 'ready';
    if (!input.entries.length)
        loadability = 'noRecipe';
    else if (input.evidence === 'illustrative')
        loadability = 'illustrative';
    else if (input.entries.some(e => !available.has(e.sourceType + ':' + e.ingredientId)))
        loadability = 'unsupported';
    else if (!experimentBowlCompatible(input.entries))
        loadability = 'bowlLimit';
    const snapshot = web.prediction;
    const video=input.videoMediaId?await findVideo(input.videoMediaId):null;
    const matching = Boolean(input.evidence === 'real' && snapshot && input.performedAt && Date.parse(snapshot.capturedAt) <= Date.parse(input.performedAt) && experimentBowlCompatible(input.entries) && snapshot.composition === compositionFingerprint(input.entries));
    return publicExperimentSchema.parse({ localVideo:video?mediaInfo(video,input.thumbnailMediaId):null,publishedAt:web.publishedAt??null,id: doc.experimentId, title: input.title, description: input.description, performedAt: input.performedAt, team: input.team, evidence: input.evidence, evidenceNotes: input.evidenceNotes, youtubeId:web.youtubeId??(input.youtubeUrl?youtubeVideoId(input.youtubeUrl):null), poster: input.poster ? '/assets/experiments/' + input.poster + '.webp' : null, durationSeconds: input.durationSeconds, entries: input.entries, preparation: input.preparation, tasters: input.evidence === 'real' ? input.tasters.filter(t => Object.values(t.scores).some(n => n !== null)).map((t, index) => ({ id: 'taster-' + (index + 1), scores: t.scores })) : [], metrics: tastingAverages(input.evidence === 'real' ? input.tasters : []).map(m => ({ ...m, predicted: matching ? snapshot?.scores[m.key] ?? null : null })), predictionCapturedAt: matching ? snapshot?.capturedAt ?? null : null, modelVersion: matching ? snapshot?.modelVersion ?? null : null, profileVersion:matching?snapshot?.profileVersion??null:null, featured: web.featured, loadability });
}
