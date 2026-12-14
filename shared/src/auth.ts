import { z } from 'zod';

export const languageSchema = z.enum(['en', 'ar', 'tr']);
export const accountTypeSchema = z.enum(['personal', 'restaurant']);
export const restaurantSchema = z.object({
  businessName: z.string().trim().min(1).max(200), businessType: z.string().trim().min(1).max(120),
  country: z.string().trim().min(1).max(120), city: z.string().trim().max(120).nullable()
}).strict();
export const emailSchema = z.string().trim().toLowerCase().pipe(z.email().max(254));
export const passwordSchema = z.string().min(12).max(128);
const profileFields = {
  name: z.string().trim().min(1).max(120), accountType: accountTypeSchema,
  preferredLanguage: languageSchema, restaurant: restaurantSchema.nullable()
};
const validBusiness = (value: { accountType: string; restaurant: unknown }) => value.accountType === 'restaurant' ? value.restaurant !== null : value.restaurant === null;
export const profileInputSchema = z.object(profileFields).strict().refine(validBusiness, { path: ['restaurant'], message: 'Business information is required for restaurant accounts only' });
export const registerInputSchema = z.object({ ...profileFields, email: emailSchema, password: passwordSchema, confirmPassword: passwordSchema }).strict()
  .refine(validBusiness, { path: ['restaurant'], message: 'Business information is required for restaurant accounts only' })
  .refine((value) => value.password === value.confirmPassword, { path: ['confirmPassword'], message: 'Passwords must match' });
export const loginInputSchema = z.object({ email: emailSchema, password: z.string().min(1).max(128) }).strict();
export const passwordInputSchema = z.object({ currentPassword: z.string().min(1).max(128), password: passwordSchema, confirmPassword: passwordSchema }).strict()
  .refine((value) => value.password === value.confirmPassword, { path: ['confirmPassword'], message: 'Passwords must match' })
  .refine((value) => value.currentPassword !== value.password, { path: ['password'], message: 'Choose a new password' });
export const publicUserSchema = z.object({ id: z.string().min(1), email: emailSchema, ...profileFields, emailVerified: z.literal(true), emailVerifiedAt: z.iso.datetime().nullable() }).strict().refine(validBusiness);
export const authResponseSchema = z.object({ data: z.object({ user: publicUserSchema, csrfToken: z.string().regex(/^[A-Za-z0-9_-]{43}$/) }).strict() }).strict();
export const successResponseSchema = z.object({ data: z.object({ success: z.literal(true) }).strict() }).strict();
export type AuthUser = z.infer<typeof publicUserSchema>;
export type AuthSession = z.infer<typeof authResponseSchema>['data'];
export type RegisterInput = z.infer<typeof registerInputSchema>;
export type LoginInput = z.infer<typeof loginInputSchema>;
export type ProfileInput = z.infer<typeof profileInputSchema>;
export type PasswordInput = z.infer<typeof passwordInputSchema>;
export const verificationCodeSchema = z.object({ code: z.string().regex(/^\d{6}$/) }).strict();
export const emptyInputSchema = z.object({}).strict();
export const deliveryErrorSchema = z.enum(['EMAIL_UNAVAILABLE', 'EMAIL_DAILY_LIMIT', 'VERIFICATION_DAILY_LIMIT', 'EMAIL_DELIVERY_UNCERTAIN']);
export const pendingVerificationSchema = z.object({
  kind: z.literal('verification_required'), maskedEmail: z.string().min(1), csrfToken: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
  expiresAt: z.iso.datetime(), resendAvailableAt: z.iso.datetime(), codeExpiresAt: z.iso.datetime().nullable(),
  delivery: z.enum(['not_sent', 'sending', 'sent', 'failed', 'uncertain']), deliveryError: deliveryErrorSchema.nullable()
}).strict();
export const pendingResponseSchema = z.object({ data: pendingVerificationSchema }).strict();
export const loginResponseSchema = z.union([authResponseSchema, pendingResponseSchema]);
export type PendingVerification = z.infer<typeof pendingVerificationSchema>;
export type LoginResult = z.infer<typeof loginResponseSchema>['data'];
