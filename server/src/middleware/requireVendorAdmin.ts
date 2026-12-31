import type { NextFunction, Request, Response } from 'express';
import type { VendorPublic } from '../../../shared/types.js';
import { slugParamSchema } from '../schemas/orderSchemas.js';
import {
  ADMIN_COOKIE_NAME,
  getAdminCookieOptions,
  getVendorAuthContextBySlug,
  isMatchingPinSignature,
  verifyAdminToken,
} from '../services/authService.js';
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
 * Verifies the httpOnly JWT admin cookie, checks PIN-rotation revocation via
 * `pinSig`, and strictly enforces tenant isolation (token vendorId === :slug vendor id).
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
      throw new HttpError(401, 'Authentication required', undefined, 'AUTH_REQUIRED');
    }

    const tokenPayload = verifyAdminToken(rawToken);
    const authContext = await getVendorAuthContextBySlug(slug);

    if (!authContext) {
      throw new HttpError(404, 'Store not found', undefined, 'STORE_NOT_FOUND');
    }

    if (tokenPayload.vendorId !== authContext.vendor.id) {
      throw new HttpError(
        403,
        'You do not have access to this store’s admin portal',
        undefined,
        'TENANT_MISMATCH',
      );
    }

    if (!isMatchingPinSignature(tokenPayload.pinSig, authContext.pinSig)) {
      res.clearCookie(ADMIN_COOKIE_NAME, getAdminCookieOptions(true));
      throw new HttpError(
        401,
        'Your admin session has expired. Please enter your 6-digit PIN again.',
        undefined,
        'SESSION_REVOKED',
      );
    }

    res.locals[ADMIN_VENDOR_LOCALS_KEY] = authContext.vendor;
    next();
  } catch (err) {
    next(err);
  }
}
