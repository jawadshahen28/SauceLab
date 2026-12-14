import { z } from 'zod';
import type { RequestHandler } from 'express';
import { experimentInputSchema, normalizeSearch } from '@saucelab/shared';
import { RecipeModel } from '../models/Recipe.js';
import { ExperimentModel } from '../models/Experiment.js';
import { databaseStatus } from '../config/database.js';
import { ExperimentAdminModel } from '../models/ExperimentAdmin.js';
import { HttpError } from '../middleware/errors.js';
import { adminExperiment, publicExperiment, validateExperimentEntries, assignExperiment, captureExperimentPrediction,validateExperimentMedia,experimentMediaIds } from '../services/experiments.js';
import {attachMedia,releaseMedia} from '../services/experimentMedia.js';
const invalid = () => new HttpError(400, 'INVALID_EXPERIMENT', 'Invalid experiment');
function id(value: unknown) { const p = z.uuid().safeParse(value); if (!p.success)
    throw invalid(); return p.data; }
export const experimentAccess: RequestHandler = async (_req, res) => { res.json({ data: { admin: Boolean(await ExperimentAdminModel.exists({ userId: res.locals.auth.user.userId }).maxTimeMS(2000)) } }); };
export const listExperiments: RequestHandler = async (req, res) => { if (databaseStatus() !== 'connected')
    throw new HttpError(503, 'DATABASE_UNAVAILABLE', 'Database unavailable'); const q = z.object({ q: z.string().max(200).optional(), featured: z.enum(['true', 'false']).optional(), evidence: z.enum(['real', 'illustrative']).optional() }).strict().safeParse(req.query); if (!q.success)
    throw invalid(); const rows = await ExperimentModel.find({ 'web.publication': 'published', ...(q.data.featured ? { 'web.featured': q.data.featured === 'true' } : {}), ...(q.data.evidence ? { 'web.input.evidence': q.data.evidence } : {}) }).sort({ 'web.featured': -1, performedAt: -1 }).limit(200).maxTimeMS(3000); const data = await Promise.all(rows.map(publicExperiment)); const term = normalizeSearch(q.data.q ?? ''); res.json({ data: data.filter(r => normalizeSearch([...Object.values(r.title), ...Object.values(r.description), ...r.entries.map(e => e.ingredientId)].join(' ')).includes(term)) }); };
export const getExperiment: RequestHandler = async (req, res) => { if (databaseStatus() !== 'connected')
    throw new HttpError(503, 'DATABASE_UNAVAILABLE', 'Database unavailable'); const record = await ExperimentModel.findOne({ experimentId: id(req.params.id), 'web.publication': 'published' }).maxTimeMS(3000); if (!record)
    throw new HttpError(404, 'EXPERIMENT_NOT_FOUND', 'Experiment not found'); res.json({ data: await publicExperiment(record) }); };
export const adminListExperiments: RequestHandler = async (_req, res) => { res.json({ data: (await ExperimentModel.find({ web: { $ne: null } }).sort({ updatedAt: -1 }).limit(200).maxTimeMS(3000)).map(adminExperiment) }); };
function publish(doc:InstanceType<typeof ExperimentModel>){
 const web=doc.web;if(!web)throw invalid();const input=web.input;
 if((!input.youtubeUrl&&!input.videoMediaId)||(input.performedAt&&Date.parse(input.performedAt)>Date.now()))throw new HttpError(409,'PUBLICATION_INCOMPLETE','A title, video and evidence type are required');
 web.publication='published';web.reviewedAt=new Date().toISOString();web.publishedAt??=web.reviewedAt;doc.markModified('web');
}
export const adminCreateExperiment: RequestHandler=async(req,res)=>{
 const parsed=z.union([z.object({input:experimentInputSchema,publish:z.boolean()}).strict(),experimentInputSchema.transform(input=>({input,publish:false}))]).safeParse(req.body);
 if(!parsed.success)throw invalid();
 if(await ExperimentModel.countDocuments({web:{$ne:null}}).maxTimeMS(3000)>=200)throw new HttpError(409,'EXPERIMENT_LIMIT','Experiment limit');
 const input=parsed.data.input;await validateExperimentEntries(input);await validateExperimentMedia(input);
 const doc=new ExperimentModel();assignExperiment(doc,input);if(parsed.data.publish)publish(doc);
 const media=experimentMediaIds(input);await attachMedia(media,doc.experimentId);
 try{await doc.save();}catch(error){await releaseMedia(media,doc.experimentId);throw error;}
 res.status(201).json({data:adminExperiment(doc)});
};
export const adminChangeExperiment:RequestHandler=async(req,res)=>{
 const doc=await ExperimentModel.findOne({experimentId:id(req.params.id),web:{$ne:null}}).maxTimeMS(3000);
 if(!doc?.web)throw new HttpError(404,'EXPERIMENT_NOT_FOUND','Experiment not found');
 const action=req.params.action;
 const parsed=(req.method==='PATCH'?z.object({input:experimentInputSchema,version:z.number().int().positive(),publish:z.boolean().optional()}).strict():action==='publish'?z.object({version:z.number().int().positive(),confirmPublic:z.literal(true).optional(),confirmEvidence:z.literal(true).optional()}).strict():action==='featured'?z.object({version:z.number().int().positive(),featured:z.boolean()}).strict():z.object({version:z.number().int().positive()}).strict()).safeParse(req.body);
 if(!parsed.success)throw invalid();if(parsed.data.version!==doc.web.version)throw new HttpError(409,'EXPERIMENT_CONFLICT','Reload before editing');
 if(doc.verificationStatus==='verified')throw new HttpError(409,'IMMUTABLE_EXPERIMENT','Verified scientific evidence is immutable');
 const previousMedia=experimentMediaIds(doc.web.input);
 if(req.method==='DELETE'){
  if(await RecipeModel.exists({experimentIds:doc.experimentId}).maxTimeMS(2000))throw new HttpError(409,'EXPERIMENT_IN_USE','Experiment is referenced by a recipe');
  const removed=await ExperimentModel.deleteOne({experimentId:doc.experimentId,'web.version':parsed.data.version,verificationStatus:{$ne:'verified'}});if(!removed.deletedCount)throw new HttpError(409,'EXPERIMENT_CONFLICT','Reload before deleting');
  await releaseMedia(previousMedia,doc.experimentId);res.json({data:{success:true}});return;
 }
 if(req.method==='PATCH'&&'input'in parsed.data){const input=experimentInputSchema.parse(parsed.data.input);await validateExperimentEntries(input);await validateExperimentMedia(input);assignExperiment(doc,input);if('publish'in parsed.data&&parsed.data.publish===true)publish(doc);}
 else if(action==='prediction')captureExperimentPrediction(doc);
 else if(action==='publish'){await validateExperimentEntries(doc.web.input);await validateExperimentMedia(doc.web.input);publish(doc);doc.web.version++;}
 else if(action==='unpublish'){doc.web.publication='draft';doc.web.featured=false;doc.web.version++;doc.markModified('web');}
 else if(action==='featured'&&'featured'in parsed.data){if(doc.web.publication!=='published')throw new HttpError(409,'PUBLICATION_REQUIRED','Publish before featuring');doc.web.featured=parsed.data.featured===true;doc.web.version++;doc.markModified('web');}
 else throw invalid();
 const nextMedia=experimentMediaIds(doc.web!.input),added=nextMedia.filter(id=>!previousMedia.includes(id));await attachMedia(added,doc.experimentId);
 try{await doc.save();}catch(error){await releaseMedia(added,doc.experimentId);throw error;}
 await releaseMedia(previousMedia.filter(id=>!nextMedia.includes(id)),doc.experimentId);res.json({data:adminExperiment(doc)});
};
export const adminPreviewExperiment: RequestHandler = async (req, res) => { const doc = await ExperimentModel.findOne({ experimentId: id(req.params.id), web: { $ne: null } }).maxTimeMS(3000); if (!doc)
    throw new HttpError(404, 'EXPERIMENT_NOT_FOUND', 'Experiment not found'); res.json({ data: await publicExperiment(doc) }); };
