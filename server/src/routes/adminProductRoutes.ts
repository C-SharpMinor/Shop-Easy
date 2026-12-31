import { Router } from 'express';
import { HttpError } from '../middleware/errorHandler.js';
import { adminImageUploadRateLimit } from '../middleware/rateLimiter.js';
import { getAuthenticatedVendor, requireVendorAdmin } from '../middleware/requireVendorAdmin.js';
import { uploadSingleImage } from '../middleware/uploadMiddleware.js';
import {
  createProductBodySchema,
  productIdParamSchema,
  updateProductBodySchema,
} from '../schemas/productSchemas.js';
import {
  createVendorProduct,
  deleteVendorProduct,
  listVendorProducts,
  updateVendorProduct,
} from '../services/productAdminService.js';
import { uploadVendorImage } from '../services/storageService.js';

export const adminProductRoutes = Router();

adminProductRoutes.get('/:slug/admin/products', requireVendorAdmin, async (_req, res, next) => {
  try {
    const vendor = getAuthenticatedVendor(res);
    const products = await listVendorProducts(vendor.id);
    res.json({ products });
  } catch (err) {
    next(err);
  }
});

adminProductRoutes.post('/:slug/admin/products', requireVendorAdmin, async (req, res, next) => {
  try {
    const vendor = getAuthenticatedVendor(res);
    const body = createProductBodySchema.parse(req.body);
    const product = await createVendorProduct(vendor.id, body);
    res.status(201).json({ product });
  } catch (err) {
    next(err);
  }
});

adminProductRoutes.patch(
  '/:slug/admin/products/:productId',
  requireVendorAdmin,
  async (req, res, next) => {
    try {
      const vendor = getAuthenticatedVendor(res);
      const { productId } = productIdParamSchema.parse(req.params);
      const body = updateProductBodySchema.parse(req.body);
      const product = await updateVendorProduct(vendor.id, productId, body);
      res.json({ product });
    } catch (err) {
      next(err);
    }
  },
);

adminProductRoutes.delete(
  '/:slug/admin/products/:productId',
  requireVendorAdmin,
  async (req, res, next) => {
    try {
      const vendor = getAuthenticatedVendor(res);
      const { productId } = productIdParamSchema.parse(req.params);
      const result = await deleteVendorProduct(vendor.id, productId);
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

adminProductRoutes.post(
  '/:slug/admin/upload',
  requireVendorAdmin,
  adminImageUploadRateLimit,
  uploadSingleImage,
  async (req, res, next) => {
    try {
      const vendor = getAuthenticatedVendor(res);
      if (!req.file) {
        throw new HttpError(400, 'Please attach an image file in the "image" field.');
      }

      const imageUrl = await uploadVendorImage(vendor.id, req.file.buffer);
      res.status(201).json({ imageUrl });
    } catch (err) {
      next(err);
    }
  },
);
