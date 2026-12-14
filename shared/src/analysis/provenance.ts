import { z } from 'zod';

export const provenanceSchema = z.object({
  sourceType: z.enum(['verified-label', 'experimental', 'heuristic', 'user-entered', 'unknown']),
  reference: z.string().min(1).max(1000).nullable(),
  verification: z.enum(['verified', 'documented', 'uncalibrated', 'unverified', 'unknown']),
  profileVersion: z.string().min(1).max(80),
  updatedAt: z.iso.datetime().nullable(),
  notes: z.string().min(1).max(2000)
}).strict().refine((source) => source.sourceType !== 'verified-label' || (source.verification === 'verified' && source.reference !== null))
  .refine((source) => source.sourceType !== 'experimental' || (['documented', 'verified'].includes(source.verification) && source.reference !== null))
  .refine((source) => source.sourceType !== 'heuristic' || source.verification === 'uncalibrated')
  .refine((source) => source.sourceType !== 'unknown' || source.verification === 'unknown');
export type Provenance = z.infer<typeof provenanceSchema>;
export const unknownSource = (version: string): Provenance => ({ sourceType: 'unknown', reference: null, verification: 'unknown', profileVersion: version, updatedAt: null, notes: 'Not supplied. Unknown is not zero or an absence declaration.' });
export function sourcedSchema<T extends z.ZodType>(schema: T) {
  return z.object({ value: schema.nullable(), provenance: provenanceSchema }).strict()
    .refine((field) => {
      const source = field as { value: unknown; provenance: Provenance };
      return source.value === null ? source.provenance.sourceType === 'unknown' : source.provenance.sourceType !== 'unknown';
    });
}
export const sensoryValueSchema = z.object({
  value: z.number().finite().min(0).max(10).nullable(), provenance: provenanceSchema,
  // A modeling interval, never a statistical confidence interval.
  uncertainty: z.tuple([z.number().min(0).max(10), z.number().min(0).max(10)]).nullable()
}).strict().refine((field) => field.value === null ? field.provenance.sourceType === 'unknown' && field.uncertainty === null : ['verified-label', 'experimental', 'heuristic'].includes(field.provenance.sourceType) && (!field.uncertainty || (field.uncertainty[0] <= field.value && field.value <= field.uncertainty[1])));
