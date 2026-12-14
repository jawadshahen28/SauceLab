import type { RequestHandler } from 'express';
import { ExperimentAdminModel } from '../models/ExperimentAdmin.js';
import { HttpError } from './errors.js';
export const requireExperimentAdmin: RequestHandler = async (_req, res, next) => { try {
    if (!await ExperimentAdminModel.exists({ userId: res.locals.auth.user.userId }).maxTimeMS(2000))
        return next(new HttpError(403, 'ADMIN_REQUIRED', 'Administrator access required'));
    next();
}
catch {
    next(new HttpError(503, 'DATABASE_UNAVAILABLE', 'Database unavailable'));
} };
