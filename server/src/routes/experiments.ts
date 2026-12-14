import { HttpError } from '../middleware/errors.js';
import type { ErrorRequestHandler } from 'express';
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { authAvailable, requireAuth, trustedMutation, requireCsrf } from '../middleware/auth.js';
import { requireExperimentAdmin } from '../middleware/experimentAdmin.js';
import * as c from '../controllers/experiments.js';
export const experimentsRouter = Router();
experimentsRouter.use((_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
experimentsRouter.get('/access', authAvailable, requireAuth, c.experimentAccess);
experimentsRouter.get('/', c.listExperiments);
experimentsRouter.get('/:id', c.getExperiment);
export const experimentWriteLimiter = rateLimit({ windowMs: 60000, limit: 40, standardHeaders: 'draft-8', legacyHeaders: false, message: { error: { code: 'EXPERIMENT_RATE_LIMITED', message: 'Try again later' } } });
export const adminExperimentsRouter = Router();
adminExperimentsRouter.use((_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
adminExperimentsRouter.use(authAvailable, requireAuth, requireExperimentAdmin);
adminExperimentsRouter.get('/', c.adminListExperiments);
adminExperimentsRouter.get('/:id/preview', c.adminPreviewExperiment);
adminExperimentsRouter.use(trustedMutation, requireCsrf, experimentWriteLimiter);
adminExperimentsRouter.post('/', c.adminCreateExperiment);
adminExperimentsRouter.patch('/:id', c.adminChangeExperiment);
adminExperimentsRouter.delete('/:id', c.adminChangeExperiment);
adminExperimentsRouter.post('/:id/:action', c.adminChangeExperiment);
const writeErrors: ErrorRequestHandler = (error: unknown, _req, _res, next) => { if (error instanceof Error && error.name === 'ValidationError')
    next(new HttpError(400, 'INVALID_EXPERIMENT', 'Invalid experiment'));
else if (error instanceof Error && error.name === 'VersionError')
    next(new HttpError(409, 'EXPERIMENT_CONFLICT', 'Reload before editing'));
else
    next(error); };
adminExperimentsRouter.use(writeErrors);
