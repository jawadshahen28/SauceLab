import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { emailService, EmailDeliveryError } from '../services/email/EmailService.js';
import { generateVerificationCode, reserveDailyEmail } from '../services/verification.js';
import { HttpError } from '../middleware/errors.js';

// Explicit one-time manual command, never invoked by startup or automated tests.
const folder = fileURLToPath(new URL('../../../.cache/', import.meta.url));
const path = fileURLToPath(new URL('../../../.cache/brevo-delivery-test.json', import.meta.url));
let providerAttempted = false;
try {
 if (env.NODE_ENV !== 'development' || env.EMAIL_PROVIDER !== 'brevo' || !env.BREVO_API_KEY || !env.BREVO_SENDER_EMAIL) throw new Error('LIVE_EMAIL_CONFIGURATION_INCOMPLETE');
 const parsed = new mongoose.mongo.MongoClient(env.MONGODB_URI);
 if (parsed.options.dbName !== 'saucelab') throw new Error('LIVE_EMAIL_DATABASE_NOT_SAUCELAB');
 await mkdir(folder, { recursive: true });
 if (await readFile(path).then(() => true, () => false)) throw new Error('LIVE_EMAIL_TEST_ALREADY_RECORDED');
 await writeFile(path, JSON.stringify({ state: 'started', providerAttempted: false, accepted: false, startedAt: new Date().toISOString() }), { flag: 'wx' });
 if (!await connectDatabase() || mongoose.connection.name !== 'saucelab') throw new Error('LIVE_EMAIL_DATABASE_UNAVAILABLE');
 await reserveDailyEmail();
 providerAttempted = true;
 // Recipient is the already-authorized configured sender; no test user is created.
 const receipt = await emailService().sendVerification(env.BREVO_SENDER_EMAIL, generateVerificationCode(), 'en', true);
 const result = { state: 'completed', providerAttempted, provider: 'brevo', providerStatus: receipt.status, messageId: receipt.messageId, accepted: receipt.accepted, inboxDeliveryConfirmed: false, permanentTestUserCreated: false, completedAt: new Date().toISOString() };
 await writeFile(path, JSON.stringify(result, null, 2)); console.info(JSON.stringify(result));
} catch (error) {
 const reason = error instanceof EmailDeliveryError ? error.reason : error instanceof HttpError ? error.code : 'LIVE_EMAIL_TEST_BLOCKED';
 const result = { state: 'failed', providerAttempted, provider: 'brevo', providerStatus: error instanceof EmailDeliveryError ? error.providerStatus : null, reason, accepted: false, inboxDeliveryConfirmed: false, permanentTestUserCreated: false };
 // Never replace an earlier attempt's evidence if the one-time guard rejected this run.
 if (providerAttempted) await writeFile(path, JSON.stringify(result, null, 2));
 console.error(JSON.stringify(result)); process.exitCode = 1;
} finally { await disconnectDatabase(); }
