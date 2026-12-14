import type { Request } from 'express';
import { buildAssistantContext, type AssistantRequest } from '@saucelab/shared';
import { listProducts } from '../../services/products.js';
import { readSession, readSessionCookie, sessionHash } from '../../services/sessions.js';
import { UserModel } from '../../models/User.js';
import { env } from '../../config/env.js';
import { databaseStatus } from '../../config/database.js';
import { AIServiceError } from '../providers/unconfigured.js';

/** Read-only optional identity; never forwards the session/user/profile to the provider. */
export async function assistantAccountMode(req: Request): Promise<AssistantRequest['accountMode']> {
  const token = readSessionCookie(req);
  if (!token || !env.JWT_SECRET) return 'guest';
  let session;
  try { session = await readSession(token); } catch { return 'guest'; }
  if (!session) return 'guest';
  if (databaseStatus() !== 'connected') throw new AIServiceError('AI_CONTEXT_UNAVAILABLE');
  try {
    const user = await UserModel.findOne({ userId: session.userId, emailVerified: true, sessions: { $elemMatch: { hash: sessionHash(session.id), expiresAt: { $gt: new Date() } } } })
      .select({ accountType: 1, _id: 0 }).maxTimeMS(2000).lean();
    return user?.accountType ?? 'guest';
  } catch { throw new AIServiceError('AI_CONTEXT_UNAVAILABLE'); }
}

export async function trustedAssistantContext(request: AssistantRequest, signal: AbortSignal, accountMode: AssistantRequest['accountMode'] = 'guest') {
  signal.throwIfAborted();
  try {
    const { data } = await listProducts({ q: '', category: 'all' });
    signal.throwIfAborted();
    // No silent bundled substitution when authoritative database data is unavailable.
    return buildAssistantContext({ ...request, accountMode }, data, accountMode);
  } catch { throw new AIServiceError('AI_CONTEXT_UNAVAILABLE'); }
}
