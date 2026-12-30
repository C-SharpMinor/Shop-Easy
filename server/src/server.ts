import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import { env } from './config/env.js';
import { supabase } from './config/supabase.js';
import { errorHandler } from './middleware/errorHandler.js';
import { adminAuthRoutes } from './routes/adminAuthRoutes.js';
import { adminOrderRoutes } from './routes/adminOrderRoutes.js';
import { adminProductRoutes } from './routes/adminProductRoutes.js';
import { adminSettingsRoutes } from './routes/adminSettingsRoutes.js';
import { publicStoreRoutes } from './routes/publicStoreRoutes.js';

export const app = express();

app.set('trust proxy', 1);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || env.allowedOrigins.includes(origin)) {
        callback(null, true);
        return;
      }
      callback(new Error(`Origin ${origin} not allowed by CORS`));
    },
    credentials: true,
  }),
);
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

app.get('/api/health', async (_req, res) => {
  const { error } = await supabase.from('vendors').select('id').limit(1);

  if (error) {
    res.status(500).json({ ok: false, error: error.message });
    return;
  }

  res.json({ ok: true, message: 'ShopEasy API & Supabase connected' });
});

app.use('/api/stores', publicStoreRoutes);
app.use('/api/stores', adminAuthRoutes);
app.use('/api/stores', adminProductRoutes);
app.use('/api/stores', adminOrderRoutes);
app.use('/api/stores', adminSettingsRoutes);

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API route not found' });
});

app.use(errorHandler);

app.listen(env.PORT, () => {
  console.log(`ShopEasy server listening on port ${env.PORT}`);
});
