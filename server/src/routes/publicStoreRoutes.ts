import { Router } from 'express';
import { HttpError } from '../middleware/errorHandler.js';
import {
  enforceValidStoreOrderRateLimit,
  publicOrderCreateRateLimit,
  publicStoreReadRateLimit,
} from '../middleware/rateLimiter.js';
import { createOrderBodySchema, slugParamSchema } from '../schemas/orderSchemas.js';
import { createStoreOrder } from '../services/orderService.js';
import { getPublicStoreBySlug } from '../services/storeService.js';

export const publicStoreRoutes = Router();

publicStoreRoutes.get('/:slug', publicStoreReadRateLimit, async (req, res, next) => {
  try {
    const { slug } = slugParamSchema.parse(req.params);
    const store = await getPublicStoreBySlug(slug);

    if (!store) {
      throw new HttpError(404, 'Store not found', undefined, 'STORE_NOT_FOUND');
    }

    res.json(store);
  } catch (err) {
    next(err);
  }
});

publicStoreRoutes.post('/:slug/orders', publicOrderCreateRateLimit, async (req, res, next) => {
  try {
    const { slug } = slugParamSchema.parse(req.params);
    const body = createOrderBodySchema.parse(req.body);
    enforceValidStoreOrderRateLimit(slug, res);
    const orderResult = await createStoreOrder(slug, body);

    res.status(201).json(orderResult);
  } catch (err) {
    next(err);
  }
});
