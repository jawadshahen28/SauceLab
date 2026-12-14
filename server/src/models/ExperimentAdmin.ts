import mongoose, { Schema } from 'mongoose';
const schema = new Schema<{
    userId: string;
    grantedAt: Date;
}>({ userId: { type: String, required: true, unique: true, immutable: true }, grantedAt: { type: Date, required: true } }, { collection: 'experiment_admins', strict: 'throw', bufferCommands: false, autoCreate: false });
export const ExperimentAdminModel = mongoose.model('ExperimentAdmin', schema);
