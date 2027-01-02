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

const isHostedCloudRuntime = Boolean(
  process.env.RAILWAY_ENVIRONMENT ||
    process.env.RAILWAY_PROJECT_ID ||
    process.env.VERCEL ||
    process.env.RENDER ||
    process.env.FLY_APP_NAME,
);

const resolvedRawNodeEnv =
  process.env.NODE_ENV?.trim() || (isHostedCloudRuntime ? 'production' : 'development');

if (!process.env.NODE_ENV?.trim() && isHostedCloudRuntime) {
  console.warn(
    '[env] Hosted cloud environment detected with NODE_ENV unset — defaulting NODE_ENV to "production" for secure cookies, HSTS, and JWT validation.',
  );
}

const portSchema = z
  .string()
  .optional()
  .transform((val) => (val && val.trim() !== '' ? Number(val) : 5000))
  .pipe(z.number().int().positive('PORT must be a positive integer'));

function parseTrustProxy(
  raw: string | undefined,
  nodeEnv: 'development' | 'test' | 'production',
): boolean | number {
  const trimmed = raw?.trim().toLowerCase();
  if (!trimmed) {
    return nodeEnv === 'production' ? 1 : false;
  }
  if (trimmed === 'true') {
    return true;
  }
  if (trimmed === 'false') {
    return false;
  }
  if (/^\d+$/.test(trimmed)) {
    const hops = Number.parseInt(trimmed, 10);
    return hops > 0 ? hops : false;
  }
  throw new Error('TRUST_PROXY must be "true", "false", or a non-negative integer hop count');
}

function parseProtectedDemoSlugs(
  raw: string | undefined,
  nodeEnv: 'development' | 'test' | 'production',
): string[] {
  if (raw === undefined) {
    return nodeEnv === 'production' ? ['demo-scents'] : [];
  }
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed || trimmed === 'none' || trimmed === 'false') {
    return [];
  }
  return trimmed
    .split(',')
    .map((slug) => slug.trim().toLowerCase())
    .filter(Boolean);
}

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
  TRUST_PROXY: z.string().optional(),
  PROXY_SHARED_SECRET: z.string().optional(),
  PROTECTED_DEMO_SLUGS: z.string().optional(),
});

const parsed = envSchema.safeParse({
  ...process.env,
  NODE_ENV: resolvedRawNodeEnv,
  SUPABASE_SERVICE_ROLE_KEY: rawServiceRoleKey,
});

if (!parsed.success) {
  const issues = parsed.error.issues
    .map((issue) => `  - ${issue.path.map(String).join('.')}: ${issue.message}`)
    .join('\n');
  throw new Error(`Invalid server environment configuration:\n${issues}`);
}

const minJwtSecretLength = parsed.data.NODE_ENV === 'production' ? 32 : 16;

if (
  parsed.data.NODE_ENV === 'production' &&
  (!parsed.data.JWT_SECRET || parsed.data.JWT_SECRET.trim().length < minJwtSecretLength)
) {
  throw new Error(
    `Invalid server environment configuration:\n  - JWT_SECRET: must be set to at least ${minJwtSecretLength} characters in production`,
  );
}

if (
  parsed.data.PROXY_SHARED_SECRET &&
  parsed.data.PROXY_SHARED_SECRET.trim().length > 0 &&
  parsed.data.PROXY_SHARED_SECRET.trim().length < 16
) {
  throw new Error(
    'Invalid server environment configuration:\n  - PROXY_SHARED_SECRET: must be at least 16 characters when set',
  );
}

const normalizedOrigins = parsed.data.CLIENT_URL.split(',')
  .map((origin) => origin.trim().replace(/\/+$/, '').toLowerCase())
  .filter(Boolean);

export const env = {
  ...parsed.data,
  allowedOrigins: normalizedOrigins,
  trustProxy: parseTrustProxy(parsed.data.TRUST_PROXY, parsed.data.NODE_ENV),
  proxySharedSecret: parsed.data.PROXY_SHARED_SECRET?.trim() || undefined,
  protectedDemoSlugs: parseProtectedDemoSlugs(
    parsed.data.PROTECTED_DEMO_SLUGS,
    parsed.data.NODE_ENV,
  ),
};

export function requireJwtSecret(): string {
  const secret = env.JWT_SECRET?.trim();
  if (!secret || secret.length < minJwtSecretLength) {
    throw new Error(
      `JWT_SECRET must be set in server/.env (at least ${minJwtSecretLength} characters) for admin authentication.`,
    );
  }
  return secret;
}
