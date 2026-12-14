import { authResponseSchema, pendingResponseSchema, loginResponseSchema, successResponseSchema, type RegisterInput, type LoginInput, type ProfileInput, type PasswordInput } from '@saucelab/shared';
import { apiRequest } from './api';

export const restoreSession = (signal?: AbortSignal) => apiRequest('/auth/me', (value) => loginResponseSchema.parse(value).data, { ...(signal ? { signal } : {}), cache: 'no-store' });
export const registerAccount = (input: RegisterInput) => apiRequest('/auth/register', (value) => pendingResponseSchema.parse(value).data, { method: 'POST', body: JSON.stringify(input) }, 12000);
export const loginAccount = (input: LoginInput) => apiRequest('/auth/login', (value) => loginResponseSchema.parse(value).data, { method: 'POST', body: JSON.stringify(input) });
export const logoutAccount = (csrf: string) => apiRequest('/auth/logout', (value) => successResponseSchema.parse(value), { method: 'POST', headers: { 'X-CSRF-Token': csrf }, body: '{}' });
export const saveProfile = (input: ProfileInput, csrf: string) => apiRequest('/users/me', (value) => authResponseSchema.parse(value).data, { method: 'PATCH', headers: { 'X-CSRF-Token': csrf }, body: JSON.stringify(input) });
export const savePassword = (input: PasswordInput, csrf: string) => apiRequest('/users/me/password', (value) => successResponseSchema.parse(value), { method: 'PATCH', headers: { 'X-CSRF-Token': csrf }, body: JSON.stringify(input) });
export const getPendingVerification = () => apiRequest('/auth/pending-verification', (value) => pendingResponseSchema.parse(value).data, { cache: 'no-store' });
export const verifyEmail = (code: string, csrf: string) => apiRequest('/auth/verify-email', (value) => authResponseSchema.parse(value).data, { method: 'POST', headers: { 'X-CSRF-Token': csrf }, body: JSON.stringify({ code }) });
export const resendVerification = (csrf: string) => apiRequest('/auth/resend-verification', (value) => pendingResponseSchema.parse(value).data, { method: 'POST', headers: { 'X-CSRF-Token': csrf }, body: '{}' }, 12000);
export const cancelVerification = (csrf: string) => apiRequest('/auth/pending-verification', (value) => successResponseSchema.parse(value), { method: 'DELETE', headers: { 'X-CSRF-Token': csrf }, body: '{}' });
