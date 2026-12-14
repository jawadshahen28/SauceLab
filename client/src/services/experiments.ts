import { adminExperimentResponseSchema, adminExperimentsResponseSchema, experimentAccessResponseSchema, experimentListResponseSchema, experimentResponseSchema, successResponseSchema, type ExperimentInput } from '@saucelab/shared';
import { apiRequest } from './api';
import { restoreSession } from './auth';
export const listExperiments = (signal?: AbortSignal) => apiRequest('/experiments', v => experimentListResponseSchema.parse(v).data, { cache: 'no-store', ...(signal ? { signal } : {}) });
export const getExperiment = (id: string, signal?: AbortSignal) => apiRequest(`/experiments/${id}`, v => experimentResponseSchema.parse(v).data, { cache: 'no-store', ...(signal ? { signal } : {}) });
export const experimentAccess = () => apiRequest('/experiments/access', v => experimentAccessResponseSchema.parse(v).data);
export const adminExperiments = () => apiRequest('/admin/experiments', v => adminExperimentsResponseSchema.parse(v).data, { cache: 'no-store' });
export const previewExperiment = (id: string) => apiRequest(`/admin/experiments/${id}/preview`, v => experimentResponseSchema.parse(v).data, { cache: 'no-store' });
async function mutation(path: `/${string}`, method: string, body: unknown) { const session = await restoreSession(); if (!('user' in session))
    throw Error('Unauthenticated'); return apiRequest(path, v => method === 'DELETE' ? successResponseSchema.parse(v) : adminExperimentResponseSchema.parse(v), { method, headers: { 'X-CSRF-Token': session.csrfToken }, body: JSON.stringify(body) }); }
export const createExperiment = (input: ExperimentInput, publish=false) => mutation('/admin/experiments', 'POST', {input,publish});
export const saveExperiment = (id: string, version: number, input: ExperimentInput, publish=false) => mutation(`/admin/experiments/${id}`, 'PATCH', { input, version,publish });
export const experimentAction = (id: string, version: number, action: 'publish' | 'unpublish' | 'prediction' | 'featured' | 'delete', extra: Record<string, unknown> = {}) => mutation(`/admin/experiments/${id}${action === 'delete' ? '' : '/' + action}`, action === 'delete' ? 'DELETE' : 'POST', { version, ...extra });
