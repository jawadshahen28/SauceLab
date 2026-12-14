import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { getAssistantStatus, postAssistantChat } from '../controllers/assistant.js';
import { trustedMutation } from '../middleware/auth.js';

export const assistantRouter = Router();
assistantRouter.get('/status', getAssistantStatus);
assistantRouter.post('/chat', trustedMutation, rateLimit({ windowMs: 60_000, limit: 5, standardHeaders: 'draft-8', legacyHeaders: false, message: { error: { code: 'RATE_LIMITED', message: 'Try again later' } } }), postAssistantChat);
