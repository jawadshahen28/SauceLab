import { z } from 'zod';
import { mixtureEntrySchema, mixtureDraftSchema, createDraft } from './mixture.js';
import { sensoryDimensions, MODEL_VERSION, PROFILE_VERSION } from './analysis/types.js';
export const experimentMetrics = [...sensoryDimensions, 'taste', 'texture', 'overall'] as const;
export const experimentMetricSchema = z.enum(experimentMetrics);
const score = z.number().finite().min(0).max(10);
export const experimentScoresSchema = z.object(Object.fromEntries(experimentMetrics.map(k => [k, score.nullable()])) as Record<typeof experimentMetrics[number], z.ZodNullable<typeof score>>).strict();
export const experimentEntrySchema = mixtureEntrySchema.extend({ grams: z.number().finite().positive().max(1000000000).refine(n => Math.abs(n * 100 - Math.round(n * 100)) < 1e-5) }).strict();
const entries = z.array(experimentEntrySchema).max(40).refine(rows => new Set(rows.map(r => r.sourceType + ':' + r.ingredientId)).size === rows.length);
const text = z.object({ en: z.string().trim().max(200), ar: z.string().trim().max(200), tr: z.string().trim().max(200) }).strict().refine(v=>Object.values(v).some(s=>s.length>0));
const descriptions = z.object({ en: z.string().trim().max(2000), ar: z.string().trim().max(2000), tr: z.string().trim().max(2000) }).strict();
export function youtubeVideoId(value: string): string | null {
    try {
        const u = new URL(value);
        if (u.protocol !== 'https:' || u.username || u.password || u.port || u.hash)
            return null;
        const host = u.hostname;
        if (!['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be', 'www.youtu.be', 'www.youtube-nocookie.com', 'youtube-nocookie.com'].includes(host))
            return null;
        let id: string | null = null;
        if (host === 'youtu.be' || host === 'www.youtu.be') {
            const m = /^\/([A-Za-z0-9_-]{11})$/.exec(u.pathname);
            id = m?.[1] ?? null;
        }
        else if (u.pathname === '/watch' && !host.includes('nocookie')) {
            if (u.searchParams.getAll('v').length !== 1)
                return null;
            id = u.searchParams.get('v');
        }
        else {
            if (host.includes('nocookie') && !u.pathname.startsWith('/embed/'))
                return null;
            const m = /^\/(?:shorts|embed)\/([A-Za-z0-9_-]{11})$/.exec(u.pathname);
            id = m?.[1] ?? null;
        }
        for (const key of u.searchParams.keys())
            if (!['v', 't', 'start', 'si', 'feature'].includes(key))
                return null;
        return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
    }
    catch {
        return null;
    }
}
export const experimentInputSchema = z.object({ sourceLanguage:z.enum(['en','ar','tr']).optional(), videoMediaId:z.uuid().nullable().optional(), thumbnailMediaId:z.uuid().nullable().optional(), title: text, description: descriptions, performedAt: z.iso.datetime().nullable(), team: z.string().trim().max(120).nullable(), evidence: z.enum(['real', 'illustrative']), evidenceNotes: z.string().trim().max(2000), youtubeUrl: z.string().max(500).refine(v => v === '' || youtubeVideoId(v) !== null), poster: z.enum(['illustrative-1', 'illustrative-2', 'illustrative-3', 'illustrative-4', 'illustrative-5', 'illustrative-6']).nullable(), durationSeconds: z.number().int().min(1).max(86400).nullable(), entries, preparation: z.array(z.string().trim().min(1).max(500)).max(30), tasters: z.array(z.object({ alias: z.string().regex(/^[A-Za-z0-9_-]{1,16}$/), scores: experimentScoresSchema.refine(values => Object.values(values).every(n => n === null || Math.abs(n * 100 - Math.round(n * 100)) < 1e-7)) }).strict()).max(30), tasterConsent: z.boolean() }).strict().refine(v=>!(v.videoMediaId&&v.youtubeUrl),{message:'Choose local video or YouTube'}).refine(v=>!v.thumbnailMediaId||Boolean(v.videoMediaId),{message:'A custom thumbnail requires an uploaded video'}).refine(v => v.evidence === 'real' || v.tasters.length === 0, { message: 'Illustrative content cannot contain actual tasting scores' }).refine(v => v.evidence === 'illustrative' || v.poster === null, { message: 'Illustrative artwork requires illustrative evidence' }).refine(v => !v.tasters.length || v.tasterConsent, { message: 'Taster aliases require consent confirmation' }).refine(v => new Set(v.tasters.map(t => t.alias)).size === v.tasters.length, { message: 'Duplicate tester aliases' });
export const experimentVideoSchema=z.object({id:z.uuid(),url:z.string().regex(/^\/api\/experiment-media\/[a-f0-9-]{36}\/video$/),thumbnail:z.string().regex(/^\/api\/experiment-media\/[a-f0-9-]{36}\/thumbnail$/),durationSeconds:z.number().finite().positive().max(86400),bytes:z.number().int().positive(),format:z.enum(['mp4','webm']),uploadedAt:z.iso.datetime()}).strict();
export const experimentMediaResponseSchema=z.object({data:experimentVideoSchema}).strict();
export const experimentThumbnailResponseSchema=z.object({data:z.object({id:z.uuid(),url:z.string().regex(/^\/api\/experiment-media\/[a-f0-9-]{36}\/thumbnail$/)}).strict()}).strict();
export const experimentTranslationInputSchema=z.object({language:z.enum(['en','ar','tr']),title:z.string().trim().min(1).max(200),description:z.string().trim().max(2000),externalProcessingConsent:z.literal(true)}).strict();
export const experimentTranslationsSchema=z.object({title:text,description:descriptions}).strict();
export const experimentSnapshotSchema = z.object({ capturedAt: z.iso.datetime(), modelVersion: z.literal(MODEL_VERSION), profileVersion: z.literal(PROFILE_VERSION), composition: z.string().max(8000), scores: experimentScoresSchema }).strict();
export const experimentWebSchema = z.object({ youtubeId:z.string().regex(/^[A-Za-z0-9_-]{11}$/).nullable().optional(), metricScale:z.literal('0-10').optional(),metricDefinitionVersion:z.literal('saucelab-tasting-v1').optional(), input: experimentInputSchema, publication: z.enum(['draft', 'published']), featured: z.boolean(), prediction: experimentSnapshotSchema.nullable(), version: z.number().int().positive(), publishedAt: z.iso.datetime().nullable().optional(), reviewedAt: z.iso.datetime().nullable() }).strict();
export const experimentMetricResultSchema = z.object({ key: experimentMetricSchema, predicted: score.nullable(), actual: z.number().finite().min(0).max(10).nullable(), count: z.number().int().nonnegative() }).strict();
export const publicExperimentSchema = z.object({ localVideo:experimentVideoSchema.nullable().optional(),publishedAt:z.iso.datetime().nullable().optional(), id: z.uuid(), title: text, description: descriptions, performedAt: z.iso.datetime().nullable(), team: z.string().nullable(), evidence: z.enum(['real', 'illustrative']), evidenceNotes: z.string(), youtubeId: z.string().regex(/^[A-Za-z0-9_-]{11}$/).nullable(), poster: z.string().regex(/^\/assets\/experiments\/(?:illustrative-[1-6]\.webp|video-fallback\.svg)$/).nullable(), durationSeconds: z.number().nullable(), entries, preparation: z.array(z.string()), tasters: z.array(z.object({ id: z.string(), scores: experimentScoresSchema }).strict()), metrics: z.array(experimentMetricResultSchema), predictionCapturedAt: z.iso.datetime().nullable(), modelVersion: z.string().nullable(), profileVersion:z.string().nullable(), featured: z.boolean(), loadability: z.enum(['ready', 'illustrative', 'unsupported', 'bowlLimit', 'noRecipe']) }).strict();
export const experimentListResponseSchema = z.object({ data: z.array(publicExperimentSchema).max(200) }).strict();
export const experimentResponseSchema = z.object({ data: publicExperimentSchema }).strict();
export const adminExperimentSchema = z.object({ id: z.uuid(), web: experimentWebSchema, immutable: z.boolean(), updatedAt: z.iso.datetime() }).strict();
export const adminExperimentsResponseSchema = z.object({ data: z.array(adminExperimentSchema).max(200) }).strict();
export const adminExperimentResponseSchema = z.object({ data: adminExperimentSchema }).strict();
export const experimentAccessResponseSchema = z.object({ data: z.object({ admin: z.boolean() }).strict() }).strict();
export type ExperimentInput = z.infer<typeof experimentInputSchema>;
export type PublicExperiment = z.infer<typeof publicExperimentSchema>;
export type AdminExperiment = z.infer<typeof adminExperimentSchema>;
export type ExperimentWeb = z.infer<typeof experimentWebSchema>;
export const blankExperimentScores = () => Object.fromEntries(experimentMetrics.map(k => [k, null])) as z.infer<typeof experimentScoresSchema>;
export function tastingAverages(tasters: ExperimentInput['tasters']) { return experimentMetrics.map(key => { const values = tasters.map(r => r.scores[key]).filter((n): n is number => n !== null); return { key, count: values.length, actual: values.length ? values.reduce((s, n) => s + Math.round(n * 100), 0) / (values.length * 100) : null }; }); }
export function experimentBowlCompatible(input: unknown) { return mixtureDraftSchema.safeParse({ ...createDraft(), entries: input }).success; }
