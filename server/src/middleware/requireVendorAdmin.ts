import type { NextFunction, Request, Response } from 'express';
import type { VendorPublic } from '../../../shared/types.js';
import { slugParamSchema } from '../schemas/orderSchemas.js';
import { ADMIN_COOKIE_NAME, verifyAdminToken } from '../services/authService.js';
import { getPublicVendorBySlug } from '../services/storeService.js';
import { HttpError } from './errorHandler.js';

const ADMIN_VENDOR_LOCALS_KEY = 'adminVendor';

export function getAuthenticatedVendor(res: Response): VendorPublic {
  const vendor = res.locals[ADMIN_VENDOR_LOCALS_KEY] as VendorPublic | undefined;
  if (!vendor) {
    throw new HttpError(500, 'Authenticated vendor context is missing');
  }
  return vendor;
}

/**
 * Verifies the httpOnly JWT admin cookie and strictly enforces tenant isolation:
 * the token's vendorId must match the resolved `:slug` vendor's database ID.
 */
export async function requireVendorAdmin(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { slug } = slugParamSchema.parse(req.params);

    const rawToken = req.cookies?.[ADMIN_COOKIE_NAME];
    if (typeof rawToken !== 'string' || rawToken.trim().length === 0) {
      throw new HttpError(401, 'Authentication required');
    }

    const tokenPayload = verifyAdminToken(rawToken);
    const vendor = await getPublicVendorBySlug(slug);

    if (!vendor) {
      throw new HttpError(404, 'Store not found');
    }

    if (tokenPayload.vendorId !== vendor.id) {
      throw new HttpError(403, 'You do not have access to this store’s admin portal');
    }

    res.locals[ADMIN_VENDOR_LOCALS_KEY] = vendor;
    next();
  } catch (err) {
    next(err);
  }
}
