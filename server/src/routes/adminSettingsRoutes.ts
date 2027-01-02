import { Router } from 'express';
import { blockProtectedDemoMutation } from '../middleware/demoStoreGuard.js';
import { getAuthenticatedVendor, requireVendorAdmin } from '../middleware/requireVendorAdmin.js';
import { updateVendorSettingsBodySchema } from '../schemas/settingsSchemas.js';
import { updateVendorSettings } from '../services/settingsAdminService.js';

export const adminSettingsRoutes = Router();

adminSettingsRoutes.patch(
  '/:slug/admin/settings',
  requireVendorAdmin,
  blockProtectedDemoMutation('Changing store settings, bank details, or WhatsApp numbers'),
  async (req, res, next) => {
    try {
      const vendor = getAuthenticatedVendor(res);
      const body = updateVendorSettingsBodySchema.parse(req.body);
      const updatedVendor = await updateVendorSettings(vendor.id, body);
      res.json({ vendor: updatedVendor });
    } catch (err) {
      next(err);
    }
  },
);
