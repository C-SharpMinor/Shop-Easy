import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import { env } from './config/env.js';
import { supabase } from './config/supabase.js';
import { createProxySecretGuardMiddleware } from './lib/clientIp.js';
import { createCsrfProtectionMiddleware } from './middleware/csrfProtection.js';
import { errorHandler, HttpError } from './middleware/errorHandler.js';
import { healthCheckRateLimit } from './middleware/rateLimiter.js';
import {
  createSecurityHeadersMiddleware,
  noStoreAdminHeaders,
} from './middleware/securityHeaders.js';
import { adminAuthRoutes } from './routes/adminAuthRoutes.js';
import { adminOrderRoutes } from './routes/adminOrderRoutes.js';
import { adminProductRoutes } from './routes/adminProductRoutes.js';
import { adminSettingsRoutes } from './routes/adminSettingsRoutes.js';
import { publicStoreRoutes } from './routes/publicStoreRoutes.js';

const HEALTH_CACHE_TTL_MS = 10_000;
let cachedHealthResult: { ok: boolean; expiresAt: number } | null = null;
let inflightHealthProbe: Promise<boolean> | null = null;

async function checkDatabaseHealthy(): Promise<boolean> {
  const now = Date.now();
  if (cachedHealthResult && cachedHealthResult.expiresAt > now) {
    return cachedHealthResult.ok;
  }

  if (inflightHealthProbe) {
    return inflightHealthProbe;
  }

  inflightHealthProbe = (async () => {
    try {
      const { error } = await supabase.from('vendors').select('id').limit(1);
      if (error) {
        console.error('[health] Supabase connectivity check failed:', error);
        cachedHealthResult = { ok: false, expiresAt: Date.now() + 3_000 };
        return false;
      }
      cachedHealthResult = { ok: true, expiresAt: Date.now() + HEALTH_CACHE_TTL_MS };
      return true;
    } catch (err) {
      console.error('[health] Unexpected health check failure:', err);
      cachedHealthResult = { ok: false, expiresAt: Date.now() + 3_000 };
      return false;
    } finally {
      inflightHealthProbe = null;
    }
  })();

  return inflightHealthProbe;
}

export const app = express();

app.disable('x-powered-by');
app.set('trust proxy', env.trustProxy);

app.use(createSecurityHeadersMiddleware(env.NODE_ENV === 'production'));
app.use(createProxySecretGuardMiddleware(env.proxySharedSecret));

app.use(
  cors({
    origin(origin, callback) {
      const normalizedOrigin = origin?.trim().replace(/\/+$/, '').toLowerCase();
      if (!normalizedOrigin || env.allowedOrigins.includes(normalizedOrigin)) {
        callback(null, true);
        return;
      }
      callback(new HttpError(403, 'Origin is not allowed by CORS.', undefined, 'CORS_BLOCKED'));
    },
    credentials: true,
    allowedHeaders: ['Content-Type', 'X-Requested-With'],
  }),
);
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());

app.get('/api/health', healthCheckRateLimit, async (_req, res) => {
  const healthy = await checkDatabaseHealthy();
  if (!healthy) {
    res.status(503).json({ ok: false, error: 'Database unavailable' });
    return;
  }

  res.json({ ok: true, message: 'ShopEasy API & Supabase connected' });
});

app.use('/api/stores', createCsrfProtectionMiddleware(env.allowedOrigins));
app.use('/api/stores/:slug/admin', noStoreAdminHeaders);

app.use('/api/stores', publicStoreRoutes);
app.use('/api/stores', adminAuthRoutes);
app.use('/api/stores', adminProductRoutes);
app.use('/api/stores', adminOrderRoutes);
app.use('/api/stores', adminSettingsRoutes);

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API route not found', code: 'NOT_FOUND' });
});

app.use(errorHandler);

app.listen(env.PORT, () => {
  console.log(`ShopEasy server listening on port ${env.PORT}`);
});
