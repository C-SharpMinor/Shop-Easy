import bcrypt from 'bcryptjs';
import type { CookieOptions } from 'express';
import jwt from 'jsonwebtoken';
import type { VendorPublic } from '../../../shared/types.js';
import { env, requireJwtSecret } from '../config/env.js';
import { supabase } from '../config/supabase.js';
import { HttpError } from '../middleware/errorHandler.js';
import { mapVendorRowToPublic, PUBLIC_VENDOR_COLUMNS } from './storeService.js';

export const ADMIN_COOKIE_NAME = 'shopeasy_admin_token';
export const ADMIN_SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;

export interface AdminTokenPayload {
  vendorId: string;
  slug: string;
}

export function buildAdminCookieOptions(options: {
  nodeEnv: 'development' | 'test' | 'production';
  sameSite: 'lax' | 'none';
  forClear?: boolean;
}): CookieOptions {
  const secure = options.nodeEnv === 'production' || options.sameSite === 'none';

  const baseOptions: CookieOptions = {
    httpOnly: true,
    sameSite: options.sameSite,
    secure,
    path: '/',
  };

  if (!options.forClear) {
    baseOptions.maxAge = ADMIN_SESSION_TTL_SECONDS * 1000;
  }

  return baseOptions;
}

export function getAdminCookieOptions(forClear = false): CookieOptions {
  return buildAdminCookieOptions({
    nodeEnv: env.NODE_ENV,
    sameSite: env.COOKIE_SAME_SITE,
    forClear,
  });
}

export function signAdminToken(payload: AdminTokenPayload): string {
  const secret = requireJwtSecret();
  return jwt.sign(payload, secret, {
    expiresIn: ADMIN_SESSION_TTL_SECONDS,
  });
}

export function verifyAdminToken(token: string): AdminTokenPayload {
  const secret = requireJwtSecret();

  try {
    const decoded = jwt.verify(token, secret);
    if (
      typeof decoded !== 'object' ||
      decoded === null ||
      typeof (decoded as Record<string, unknown>).vendorId !== 'string' ||
      typeof (decoded as Record<string, unknown>).slug !== 'string'
    ) {
      throw new HttpError(401, 'Invalid session token');
    }

    const record = decoded as Record<string, string>;
    if (!record.vendorId || !record.slug) {
      throw new HttpError(401, 'Invalid session token');
    }

    return {
      vendorId: record.vendorId,
      slug: record.slug,
    };
  } catch (err) {
    if (err instanceof HttpError) {
      throw err;
    }
    throw new HttpError(401, 'Session expired. Please log in again.');
  }
}

export async function authenticateVendorPin(slug: string, pin: string): Promise<VendorPublic> {
  const normalizedSlug = slug.trim().toLowerCase();

  const { data: vendorRow, error } = await supabase
    .from('vendors')
    .select(`${PUBLIC_VENDOR_COLUMNS}, admin_pin_hash`)
    .eq('slug', normalizedSlug)
    .maybeSingle();

  if (error) {
    throw new HttpError(500, `Failed to verify vendor credentials: ${error.message}`);
  }

  if (!vendorRow) {
    throw new HttpError(404, 'Store not found');
  }

  const pinHash =
    typeof (vendorRow as Record<string, unknown>).admin_pin_hash === 'string'
      ? String((vendorRow as Record<string, unknown>).admin_pin_hash)
      : '';

  const isMatch = pinHash ? await bcrypt.compare(pin, pinHash) : false;
  if (!isMatch) {
    throw new HttpError(401, 'Incorrect 6-digit PIN');
  }

  return mapVendorRowToPublic(vendorRow as Record<string, unknown>);
}
