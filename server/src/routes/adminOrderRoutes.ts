import { Router } from 'express';
import { getAuthenticatedVendor, requireVendorAdmin } from '../middleware/requireVendorAdmin.js';
import {
  orderIdParamSchema,
  orderStatusFilterQuerySchema,
  updateOrderStatusBodySchema,
} from '../schemas/orderSchemas.js';
import { listVendorOrders, updateVendorOrderStatus } from '../services/orderAdminService.js';

export const adminOrderRoutes = Router();

adminOrderRoutes.get('/:slug/admin/orders', requireVendorAdmin, async (req, res, next) => {
  try {
    const vendor = getAuthenticatedVendor(res);
    const { status, offset } = orderStatusFilterQuerySchema.parse(req.query);
    const result = await listVendorOrders(vendor.id, status, offset);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

adminOrderRoutes.patch(
  '/:slug/admin/orders/:orderId',
  requireVendorAdmin,
  async (req, res, next) => {
    try {
      const vendor = getAuthenticatedVendor(res);
      const { orderId } = orderIdParamSchema.parse(req.params);
      const { status } = updateOrderStatusBodySchema.parse(req.body);
      const result = await updateVendorOrderStatus(vendor.id, orderId, status);
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);
