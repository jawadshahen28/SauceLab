import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';

// Resolve from this module so both workspace scripts and compiled builds work.
dotenv.config({ path: fileURLToPath(new URL('../../.env', import.meta.url)), quiet: true });

const envSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  CLIENT_URL: z.url().default('http://localhost:5173'),
  MONGODB_URI: z.string().trim().refine((value) => !value || /^mongodb(\+srv)?:\/\//.test(value)).default(''),
  JWT_SECRET: z.string().refine((value) => value === '' || (value.length >= 43 && !/\s/.test(value))).default(''),
  EMAIL_PROVIDER: z.enum(['', 'brevo']).default(''),
  BREVO_API_KEY: z.string().default(''),
  BREVO_SENDER_EMAIL: z.union([z.literal(''), z.email()]).default(''),
  BREVO_SENDER_NAME: z.string().min(1).max(120).default('SauceLab'),
  EMAIL_VERIFICATION_SECRET: z.string().refine((value) => value === '' || (value.length >= 43 && !/\s/.test(value))).default(''),
  EMAIL_DAILY_LIMIT: z.coerce.number().int().min(1).max(250).default(50),
  EMAIL_ACCOUNT_DAILY_LIMIT: z.coerce.number().int().min(1).max(10).default(5),
  EXPERIMENT_MEDIA_DIR: z.string().max(4096).default(''),
  EXPERIMENT_MAX_VIDEO_MB: z.coerce.number().int().min(1).max(1024).default(200),
  EXPERIMENT_FFMPEG_PATH: z.string().max(4096).default(''),
  EXPERIMENT_FFPROBE_PATH: z.string().max(4096).default(''),
  AI_PROVIDER: z.enum(['gemini']).default('gemini'),
  GEMINI_API_KEY: z.string().trim().default(''),
  GEMINI_MODEL: z.string().trim().max(100).regex(/^[a-zA-Z0-9.-]*$/).default('')
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  // Report names only; configuration errors must never print credential values.
  throw new Error(`Invalid environment variables: ${parsed.error.issues.map((issue) => issue.path.join('.')).join(', ')}`);
}

export const env = parsed.data;
