import { Router } from 'express';
import { HttpError } from '../middleware/errorHandler.js';
import {
  checkPinAttemptAllowed,
  clearSuccessfulPinAttempt,
  recordFailedPinAttempt,
} from '../middleware/pinRateLimiter.js';
import { formatRetryAfterMessage } from '../middleware/rateLimiter.js';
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
    const rateStatus = checkPinAttemptAllowed(req.ip, slug);

    if (!rateStatus.allowed) {
      res.setHeader('Retry-After', String(rateStatus.retryAfterSeconds));
      const actionLabel =
        rateStatus.scope === 'store'
          ? 'failed PIN attempts on this store'
          : 'incorrect PIN attempts';
      throw new HttpError(
        429,
        formatRetryAfterMessage(rateStatus.retryAfterSeconds, actionLabel),
        undefined,
        'PIN_RATE_LIMITED',
      );
    }

    const { pin } = adminLoginBodySchema.parse(req.body);

    let authResult: Awaited<ReturnType<typeof authenticateVendorPin>>;
    try {
      authResult = await authenticateVendorPin(slug, pin);
    } catch (err) {
      if (err instanceof HttpError && err.statusCode === 401) {
        recordFailedPinAttempt(req.ip, slug);
      }
      throw err;
    }

    clearSuccessfulPinAttempt(req.ip, slug);
    const token = signAdminToken({
      vendorId: authResult.vendor.id,
      slug: authResult.vendor.slug,
      pinSig: authResult.pinSig,
    });
    res.cookie(ADMIN_COOKIE_NAME, token, getAdminCookieOptions());

    res.json({ vendor: authResult.vendor });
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
