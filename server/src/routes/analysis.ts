import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { postMixtureAnalysis } from '../controllers/analysis.js';
import { HttpError } from '../middleware/errors.js';

export const analysisRouter = Router();
analysisRouter.post('/mixture', rateLimit({windowMs:60_000,limit:60,standardHeaders:'draft-8',legacyHeaders:false,message:{error:{code:'RATE_LIMITED',message:'Too many analysis requests'}}}), (req,_res,next) => {
  if(!req.is('application/json'))throw new HttpError(415,'JSON_REQUIRED','JSON content type required');
  next();
}, postMixtureAnalysis);
