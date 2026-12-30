import { Router } from 'express';
import type { VendorPublic } from '../../../shared/types.js';
import { HttpError } from '../middleware/errorHandler.js';
import {
  buildPinRateLimitKey,
  checkPinRateLimit,
  clearPinFailures,
  recordPinFailure,
} from '../middleware/pinRateLimiter.js';
import { getAuthenticatedVendor, requireVendorAdmin } from '../middleware/requireVendorAdmin.js';
import { adminLoginBodySchema } from '../schemas/authSchemas.js';
import { slugParamSchema } from '../schemas/orderSchemas.js';
import {
  ADMIN_COOKIE_NAME,
  authenticateVendorPin,
  getAdminCookieOptions,
  signAdminToken,
} from '../services/authService.js';

export const adminAuthRoutes = Router();

adminAuthRoutes.post('/:slug/admin/login', async (req, res, next) => {
  try {
    const { slug } = slugParamSchema.parse(req.params);
    const rateLimitKey = buildPinRateLimitKey(req.ip, slug);
    const rateStatus = checkPinRateLimit(rateLimitKey);

    if (!rateStatus.allowed) {
      res.setHeader('Retry-After', String(rateStatus.retryAfterSeconds));
      const minutes = Math.max(1, Math.ceil(rateStatus.retryAfterSeconds / 60));
      throw new HttpError(
        429,
        `Too many incorrect PIN attempts. Please try again in ${minutes} minute${minutes === 1 ? '' : 's'}.`,
      );
    }

    const { pin } = adminLoginBodySchema.parse(req.body);

    let vendor: VendorPublic;
    try {
      vendor = await authenticateVendorPin(slug, pin);
    } catch (err) {
      if (err instanceof HttpError && err.statusCode === 401) {
        recordPinFailure(rateLimitKey);
      }
      throw err;
    }

    clearPinFailures(rateLimitKey);
    const token = signAdminToken({ vendorId: vendor.id, slug: vendor.slug });
    res.cookie(ADMIN_COOKIE_NAME, token, getAdminCookieOptions());

    res.json({ vendor });
  } catch (err) {
    next(err);
  }
});

adminAuthRoutes.post('/:slug/admin/logout', (req, res, next) => {
  try {
    slugParamSchema.parse(req.params);
    res.clearCookie(ADMIN_COOKIE_NAME, getAdminCookieOptions(true));
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

adminAuthRoutes.get('/:slug/admin/me', requireVendorAdmin, (_req, res) => {
  res.json({ vendor: getAuthenticatedVendor(res) });
});
