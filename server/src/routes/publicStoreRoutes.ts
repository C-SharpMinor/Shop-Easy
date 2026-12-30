import { Router } from 'express';
import { HttpError } from '../middleware/errorHandler.js';
import { createOrderBodySchema, slugParamSchema } from '../schemas/orderSchemas.js';
import { createStoreOrder } from '../services/orderService.js';
import { getPublicStoreBySlug } from '../services/storeService.js';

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

publicStoreRoutes.post('/:slug/orders', async (req, res, next) => {
  try {
    const { slug } = slugParamSchema.parse(req.params);
    const body = createOrderBodySchema.parse(req.body);
    const orderResult = await createStoreOrder(slug, body);

    res.status(201).json(orderResult);
  } catch (err) {
    next(err);
  }
});
