import type { z } from 'zod';
import type { RegisterInput } from '@saucelab/shared';
import { ApiError } from '../../services/api.js';
export const authErrorCodes = ['INVALID_CREDENTIALS', 'EMAIL_IN_USE', 'CURRENT_PASSWORD_INVALID', 'VALIDATION_ERROR', 'AUTH_RATE_LIMITED', 'RATE_LIMITED', 'UNAUTHENTICATED', 'CSRF_INVALID', 'CONCURRENT_UPDATE', 'ACCOUNT_DOWNGRADE_NOT_ALLOWED', 'REGISTRATION_UNAVAILABLE', 'VERIFICATION_UNAVAILABLE', 'EMAIL_UNAVAILABLE', 'EMAIL_DAILY_LIMIT', 'VERIFICATION_DAILY_LIMIT', 'EMAIL_DELIVERY_UNCERTAIN', 'PENDING_SESSION_INVALID', 'EMAIL_ALREADY_VERIFIED', 'OTP_INVALID', 'OTP_EXPIRED', 'OTP_CONSUMED', 'OTP_ATTEMPTS_EXCEEDED', 'VERIFICATION_COOLDOWN'] as const;
export function authErrorKey(error: unknown) { const code = error instanceof ApiError ? error.serverCode : undefined; return `auth.errors.${authErrorCodes.find((item) => item === code) ?? 'UNAVAILABLE'}` as const; }
export type FormErrors = Record<string, boolean>;
export function validateForm<T>(schema: z.ZodType<T>, input: unknown, setErrors: (value: FormErrors) => void): T | null {
  const result = schema.safeParse(input);
  setErrors(result.success ? {} : Object.fromEntries(result.error.issues.map((issue) => [issue.path.join('.'), true])));
  return result.success ? result.data : null;
}
export const emptyRestaurant: NonNullable<RegisterInput['restaurant']> = { businessName: '', businessType: '', country: '', city: '' };
export function safeReturnDestination(value: string | null) { return value && ['/profile', '/settings', '/my-lab'].includes(value) ? value : '/profile'; }
