import { Router } from 'express';
import { z } from 'zod';
import { HttpError } from '../middleware/errorHandler.js';
import { getPublicStoreBySlug } from '../services/storeService.js';

const slugParamSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(1, 'Store slug is required')
    .max(80, 'Store slug is too long')
    .regex(/^[a-z0-9-]+$/i, 'Store slug may only contain letters, numbers, and hyphens'),
});

export const publicStoreRoutes = Router();

publicStoreRoutes.get('/:slug', async (req, res, next) => {
  try {
    const { slug } = slugParamSchema.parse(req.params);
    const store = await getPublicStoreBySlug(slug);

    if (!store) {
      throw new HttpError(404, 'Store not found');
    }

    res.json(store);
  } catch (err) {
    next(err);
  }
});
