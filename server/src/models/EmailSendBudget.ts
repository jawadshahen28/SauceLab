import mongoose, { Schema } from 'mongoose';
export interface EmailSendBudget { _id: string; attempts: number; expiresAt: Date }
const schema = new Schema<EmailSendBudget>({ _id: { type: String, required: true }, attempts: { type: Number, required: true, min: 0 }, expiresAt: { type: Date, required: true } }, { collection: 'email_send_budgets', versionKey: false, strict: 'throw', autoCreate: false, bufferCommands: false });
schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export const EmailSendBudgetModel = mongoose.model<EmailSendBudget>('EmailSendBudget', schema);
