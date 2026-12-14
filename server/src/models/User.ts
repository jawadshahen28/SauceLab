import { randomUUID } from 'node:crypto';
import mongoose, { Schema } from 'mongoose';
import { userDocumentSchema, type UserRecord } from '../validators/records.js';
import { modelOptions, validateDocument } from './validation.js';

const schema = new Schema<UserRecord>({
  userId: { type: String, default: () => randomUUID(), unique: true, immutable: true }, name: { type: String, trim: true, required: true },
  email: { type: String, trim: true, lowercase: true, required: true, unique: true }, passwordHash: { type: String, required: true, select: false },
  accountType: { type: String, required: true, enum: ['personal', 'restaurant'] }, preferredLanguage: { type: String, default: 'en', enum: ['en', 'ar', 'tr'] }, restaurant: { type: Schema.Types.Mixed, default: null },
  sessions: { type: [{ _id: false, hash: { type: String, required: true }, expiresAt: { type: Date, required: true } }], default: [] },
  emailVerified: { type: Boolean, default: false }, emailVerifiedAt: { type: Date, default: null },
  pendingVerification: { type: Schema.Types.Mixed, default: null }, verificationChallenge: { type: Schema.Types.Mixed, default: null }, verificationLimits: { type: Schema.Types.Mixed, default: null }
}, { ...modelOptions, optimisticConcurrency: true, collection: 'users', toJSON: { transform(_document, value) { delete (value as Record<string, unknown>).passwordHash; delete (value as Record<string, unknown>).sessions; return value; } }, toObject: { transform(_document, value) { delete (value as Record<string, unknown>).passwordHash; delete (value as Record<string, unknown>).sessions; return value; } } });
for (const kind of ['toJSON', 'toObject'] as const) schema.set(kind, { transform(_document, value) { for (const field of ['passwordHash', 'sessions', 'pendingVerification', 'verificationChallenge', 'verificationLimits']) delete (value as Record<string, unknown>)[field]; return value; } });
schema.index({ emailVerified: 1 });
// No TTL index on users: expiration must never delete an account.
// Validation needs the hash internally even though serialization hides it.
validateDocument(schema, userDocumentSchema);
schema.pre('validate', function () {
  if (this.passwordHash && this.passwordHash.length < 20) this.invalidate('passwordHash', 'Invalid password hash');
});
export const UserModel = mongoose.model<UserRecord>('User', schema);
