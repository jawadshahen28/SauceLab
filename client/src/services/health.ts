import { apiRequest, ApiError } from './api';
import type { HealthResponse } from '../types/api';

function decodeHealth(value: unknown): HealthResponse {
  if (typeof value !== 'object' || value === null || !('status' in value) || !('service' in value)
    || value.status !== 'ok' || value.service !== 'SauceLab API') {
    throw new ApiError('INVALID_RESPONSE');
  }
  return { status: value.status, service: value.service };
}

export const getHealth = (signal: AbortSignal) => apiRequest('/health', decodeHealth, { signal, cache: 'no-store' });
