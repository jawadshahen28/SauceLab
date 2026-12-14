import type { Schema } from 'mongoose';
import type { z } from 'zod';

export const modelOptions = { timestamps: true, strict: 'throw', bufferCommands: false, autoCreate: false } as const;

export function validateDocument<T extends object>(schema: Schema<T>, validator: z.ZodType, map: (value: Record<string, unknown>) => unknown = (value) => value) {
  schema.pre('validate', function () {
    const value = this.toObject({ transform: false, depopulate: true }) as Record<string, unknown>;
    delete value._id; delete value.__v; delete value.createdAt; delete value.updatedAt;
    const result = validator.safeParse(map(value));
    if (!result.success) for (const issue of result.error.issues) this.invalidate(issue.path.join('.') || 'document', issue.message);
  });
  // Future writes must validate full documents, including evidence and references.
  schema.pre(['updateOne', 'updateMany', 'findOneAndUpdate', 'replaceOne', 'findOneAndReplace'], function () {
    throw new Error('Use a validated document save; query updates are not supported');
  });
}
