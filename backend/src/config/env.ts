import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Load root .env first, then allow backend/.env to override
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../.env'), override: true });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  FRONTEND_URL: z.string().default('http://localhost:3000'),

  GROQ_API_KEY: z.string().default(''),
  GROQ_MODEL: z.string().default('llama-3.3-70b-versatile'),
  GROQ_TEMPERATURE: z.coerce.number().min(0).max(1).default(0.2),
  GROQ_MAX_TOKENS: z.coerce.number().int().min(64).max(4096).default(1024),
  GROQ_TIMEOUT_MS: z.coerce.number().int().min(1000).max(120000).default(30000),
  GROQ_MAX_RETRIES: z.coerce.number().int().min(0).max(5).default(2),

  MONGODB_URI: z.string().default(''),

  JWT_SECRET: z
    .string()
    .default('dev-insecure-campusgpt-jwt-secret-change-in-production-32chars'),
  JWT_EXPIRES_IN: z.string().default('7d'),
  ENABLE_DEMO_LOGIN: z
    .string()
    .optional()
    .transform((v) => (v === undefined ? undefined : v.toLowerCase() === 'true')),

  CHUNK_SIZE: z.coerce.number().int().min(100).max(4000).default(800),
  CHUNK_OVERLAP: z.coerce.number().int().min(0).max(1000).default(150),
  TOP_K: z.coerce.number().int().min(1).max(20).default(5),
  SIMILARITY_THRESHOLD: z.coerce.number().min(0).max(1).default(0.28),

  EMBEDDING_MODEL: z.string().default('Xenova/all-MiniLM-L6-v2'),
  EMBEDDING_CACHE_DIR: z.string().default('./.cache/transformers'),
  VECTOR_SEARCH_INDEX: z.string().default('campusgpt_vector_index'),

  MAX_FILE_SIZE_MB: z.coerce.number().positive().max(50).default(15),

  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(900000),
  RATE_LIMIT_MAX_REQUESTS: z.coerce.number().int().positive().default(150),
  CHAT_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(40),

  ADMIN_NAME: z.string().default('CIT Administrator'),
  ADMIN_EMAIL: z.string().default('admin@cit.edu'),
  ADMIN_PASSWORD: z.string().default(''),
  STUDENT_NAME: z.string().default('Demo Student'),
  STUDENT_EMAIL: z.string().default('student@cit.edu'),
  STUDENT_PASSWORD: z.string().default(''),
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;

export const isDemoLoginEnabled = (): boolean => {
  if (typeof env.ENABLE_DEMO_LOGIN === 'boolean') return env.ENABLE_DEMO_LOGIN;
  return env.NODE_ENV !== 'production';
};

if (env.NODE_ENV === 'production') {
  if (env.JWT_SECRET.startsWith('dev-insecure-') || env.JWT_SECRET.includes('replace_with_') || env.JWT_SECRET.length < 32) {
    console.error('[SECURITY FATAL] In production, JWT_SECRET must be a strong random string of at least 32 characters.');
    process.exit(1);
  }
}

export const isGroqConfigured = (): boolean =>
  Boolean(env.GROQ_API_KEY && env.GROQ_API_KEY !== 'your_groq_api_key_here');

export const isMongoConfigured = (): boolean =>
  Boolean(env.MONGODB_URI && !env.MONGODB_URI.includes('<username>'));
