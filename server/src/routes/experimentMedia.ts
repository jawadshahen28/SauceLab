import {Router,type RequestHandler} from 'express';
import {rateLimit} from 'express-rate-limit';
import {z} from 'zod';
import {experimentMediaResponseSchema,experimentThumbnailResponseSchema,experimentTranslationInputSchema} from '@saucelab/shared';
import {authAvailable,requireAuth,requireCsrf} from '../middleware/auth.js';
import {requireExperimentAdmin} from '../middleware/experimentAdmin.js';
import {HttpError} from '../middleware/errors.js';
import {isTrustedClientOrigin} from '../config/origin.js';
import {ExperimentModel} from '../models/Experiment.js';
import {receiveExperimentMedia,mediaInfo,deleteUnusedMedia,streamMedia,maxVideoBytes,findVideo} from '../services/experimentMedia.js';
import {translateExperiment} from '../ai/providers/experimentTranslation.js';

export const adminExperimentMediaRouter=Router(),experimentMediaRouter=Router();
const active=new Set<string>();
export const mediaUploadLimiter=rateLimit({windowMs:60000,limit:12,standardHeaders:'draft-8',legacyHeaders:false,message:{error:{code:'MEDIA_RATE_LIMITED',message:'Try again later'}}});
adminExperimentMediaRouter.use(authAvailable,requireAuth,requireExperimentAdmin);
adminExperimentMediaRouter.get('/settings',(_req,res)=>res.json({data:{maxVideoBytes:maxVideoBytes(),maxThumbnailBytes:8*1024*1024}}));
adminExperimentMediaRouter.get('/:id',async(req,res)=>res.json(experimentMediaResponseSchema.parse({data:mediaInfo(await findVideo(String(req.params.id)))})));
adminExperimentMediaRouter.use((req,_res,next)=>{if(!isTrustedClientOrigin(req.get('Origin'))||req.get('Sec-Fetch-Site')==='cross-site')return next(new HttpError(403,'ORIGIN_NOT_ALLOWED','Origin not allowed'));next();},requireCsrf,mediaUploadLimiter);
function upload(kind:'video'|'thumbnail'):RequestHandler{return async(req,res)=>{const owner=String(res.locals.auth.user.userId);if(active.has(owner)||active.size>=2)throw new HttpError(409,'MEDIA_BUSY','An upload is already in progress');active.add(owner);try{const row=await receiveExperimentMedia(req,res,kind);res.status(201).json(kind==='video'?experimentMediaResponseSchema.parse({data:mediaInfo(row)}):experimentThumbnailResponseSchema.parse({data:{id:row.mediaId,url:`/api/experiment-media/${row.mediaId}/thumbnail`}}));}finally{active.delete(owner);}};}
adminExperimentMediaRouter.post('/',upload('video'));
adminExperimentMediaRouter.post('/thumbnail',upload('thumbnail'));
adminExperimentMediaRouter.post('/translate',async(req,res)=>{const parsed=experimentTranslationInputSchema.safeParse(req.body);if(!parsed.success)throw new HttpError(400,'INVALID_EXPERIMENT','Invalid translation request');res.json({data:await translateExperiment(parsed.data)});});
adminExperimentMediaRouter.delete('/:id',async(req,res)=>{const parsed=z.uuid().safeParse(req.params.id);if(!parsed.success)throw new HttpError(404,'MEDIA_NOT_FOUND','Media not found');if(!await deleteUnusedMedia(parsed.data))throw new HttpError(409,'MEDIA_IN_USE','Media remains referenced');res.json({data:{success:true}});});
experimentMediaRouter.get('/:id/:kind',async(req,res,next)=>{
 const id=z.uuid().safeParse(req.params.id);if(!id.success)throw new HttpError(404,'MEDIA_NOT_FOUND','Media not found');
 if(await ExperimentModel.exists({'web.publication':'published',$or:[{'web.input.videoMediaId':id.data},{'web.input.thumbnailMediaId':id.data}]})){await streamMedia(req,res);return;}
 next('route');
});
experimentMediaRouter.get('/:id/:kind',authAvailable,requireAuth,requireExperimentAdmin,streamMedia);
