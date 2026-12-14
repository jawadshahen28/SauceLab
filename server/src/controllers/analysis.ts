import { analysisRequestSchema } from '@saucelab/shared';
import { validateBody } from '../middleware/validate.js';
import { mixtureAnalysis } from '../services/analysis.js';

export const postMixtureAnalysis = validateBody(analysisRequestSchema, (input) => (_req,res) => {
  res.setHeader('Cache-Control','no-store');
  res.json({ data: mixtureAnalysis(input) });
});
