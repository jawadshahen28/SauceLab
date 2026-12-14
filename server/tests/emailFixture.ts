import type { EmailMessage, EmailProvider } from '../src/services/email/EmailService.js';
// In-memory local-test inbox only. Never serialize its messages/code to logs or API.
export function testInbox() {
 const messages: EmailMessage[] = [];
 const provider: EmailProvider = { async send(message) { messages.push(message); return { status: 201, accepted: true, messageId: 'isolated-test-message' }; } };
 return { provider, messages, code(email: string) { const match = [...messages].reverse().find((message) => message.to === email)?.text.match(/\b\d{6}\b/); if (!match) throw new Error('Missing isolated test email'); return match[0]; } };
}
