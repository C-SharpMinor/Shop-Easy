import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const rawServiceRoleKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERIVCE_ROLE_KEY;

if (!process.env.SUPABASE_SERVICE_ROLE_KEY && process.env.SUPABASE_SERIVCE_ROLE_KEY) {
  console.warn(
    '[env] Detected misspelled SUPABASE_SERIVCE_ROLE_KEY in .env — please rename it to SUPABASE_SERVICE_ROLE_KEY.',
  );
}

const portSchema = z
  .string()
  .optional()
  .transform((val) => (val && val.trim() !== '' ? Number(val) : 5000))
  .pipe(z.number().int().positive('PORT must be a positive integer'));

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: portSchema,
  CLIENT_URL: z.string().min(1).default('http://localhost:5173'),
  SUPABASE_URL: z.url('SUPABASE_URL must be a valid URL'),
  SUPABASE_SERVICE_ROLE_KEY: z
    .string()
    .min(1, 'SUPABASE_SERVICE_ROLE_KEY is required in server/.env'),
  SUPABASE_STORAGE_BUCKET: z.string().min(1).default('product-images'),
  JWT_SECRET: z.string().optional(),
  COOKIE_SAME_SITE: z.enum(['lax', 'none']).default('lax'),
});

const parsed = envSchema.safeParse({
  ...process.env,
  SUPABASE_SERVICE_ROLE_KEY: rawServiceRoleKey,
});

if (!parsed.success) {
  const issues = parsed.error.issues
    .map((issue) => `  - ${issue.path.map(String).join('.')}: ${issue.message}`)
    .join('\n');
  throw new Error(`Invalid server environment configuration:\n${issues}`);
}

export const env = {
  ...parsed.data,
  allowedOrigins: parsed.data.CLIENT_URL.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
};

export function requireJwtSecret(): string {
  if (!env.JWT_SECRET || env.JWT_SECRET.length < 16) {
    throw new Error(
      'JWT_SECRET must be set in server/.env (at least 16 characters) for admin authentication.',
    );
  }
  return env.JWT_SECRET;
}
