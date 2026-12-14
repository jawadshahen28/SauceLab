import { env } from '../../config/env.js';
import { verificationEmail, type EmailLanguage } from './templates.js';

export interface EmailMessage { to: string; subject: string; html: string; text: string }
export interface DeliveryReceipt { status: number; messageId: string | null; accepted: true }
export type EmailFailureReason = 'NOT_CONFIGURED' | 'IP_NOT_AUTHORIZED' | 'ACCOUNT_NOT_ACTIVATED' | 'AUTHORIZATION_REJECTED' | 'SENDER_REJECTED' | 'QUOTA_REACHED' | 'REQUEST_REJECTED' | 'PROVIDER_UNAVAILABLE' | 'DELIVERY_UNCERTAIN';
export class EmailDeliveryError extends Error {
 constructor(public readonly reason: EmailFailureReason, public readonly providerStatus: number | null = null) { super(reason); }
}
export interface EmailProvider { send: (message: EmailMessage) => Promise<DeliveryReceipt> }
export class BrevoProvider implements EmailProvider {
 constructor(private readonly transport: typeof fetch = fetch) {}
 async send(message: EmailMessage): Promise<DeliveryReceipt> {
  if (env.EMAIL_PROVIDER !== 'brevo' || !env.BREVO_API_KEY || !env.BREVO_SENDER_EMAIL) throw new EmailDeliveryError('NOT_CONFIGURED');
  let response: Response;
  try {
   response = await this.transport('https://api.brevo.com/v3/smtp/email', { method: 'POST', signal: AbortSignal.timeout(4000), redirect: 'error', headers: { 'api-key': env.BREVO_API_KEY, 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ sender: { email: env.BREVO_SENDER_EMAIL, name: env.BREVO_SENDER_NAME }, to: [{ email: message.to }], subject: message.subject, htmlContent: message.html, textContent: message.text, tags: ['saucelab-verification'] }) });
  } catch { throw new EmailDeliveryError('DELIVERY_UNCERTAIN'); }
  const body: unknown = await response.json().catch(() => null);
  if (response.status !== 201) {
   // Classify known issues privately; never propagate raw provider text/recipients.
   const raw = body && typeof body === 'object' && 'message' in body && typeof body.message === 'string' ? body.message : '';
   const reason: EmailFailureReason = /ip.*(authoriz|allow|whitelist)|unrecogn.*ip/i.test(raw) ? 'IP_NOT_AUTHORIZED' : /activat|suspend/i.test(raw) ? 'ACCOUNT_NOT_ACTIVATED' : /sender|domain.*verif/i.test(raw) ? 'SENDER_REJECTED' : response.status === 429 || /quota|credit|limit.*reach/i.test(raw) ? 'QUOTA_REACHED' : [401,403].includes(response.status) ? 'AUTHORIZATION_REJECTED' : response.status >= 500 ? 'DELIVERY_UNCERTAIN' : 'REQUEST_REJECTED';
   throw new EmailDeliveryError(reason, response.status);
  }
  const messageId = body && typeof body === 'object' && 'messageId' in body && typeof body.messageId === 'string' && body.messageId.length <= 500 ? body.messageId : null;
  return { status: response.status, messageId, accepted: true };
 }
}
export class EmailService {
 constructor(private readonly provider: EmailProvider) {}
 sendVerification(to: string, code: string, language: EmailLanguage, test = false) { return this.provider.send({ to, ...verificationEmail(code, language, test) }); }
}
let service = new EmailService(new BrevoProvider());
export const emailService = () => service;
export function setEmailProviderForTests(provider: EmailProvider) {
 if (env.NODE_ENV !== 'test') throw new Error('Email provider injection is test-only');
 service = new EmailService(provider);
}
