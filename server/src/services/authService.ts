import { createHmac, timingSafeEqual } from 'node:crypto';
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
export const ADMIN_JWT_ISSUER = 'shopeasy';
export const ADMIN_JWT_AUDIENCE = 'shopeasy-admin';

export interface AdminTokenPayload {
  vendorId: string;
  slug: string;
  pinSig: string;
}

export interface VendorAuthContext {
  vendor: VendorPublic;
  pinSig: string;
}

/**
 * Derives a short keyed HMAC fingerprint from a vendor's bcrypt PIN hash so
 * rotating the vendor's PIN automatically invalidates all active JWT sessions
 * without exposing `admin_pin_hash` or requiring a DB schema change.
 */
export function computePinSignature(pinHash: string, secret: string): string {
  return createHmac('sha256', secret).update(pinHash).digest('hex').slice(0, 24);
}

export function isMatchingPinSignature(tokenPinSig: string, expectedPinSig: string): boolean {
  if (!tokenPinSig || !expectedPinSig) {
    return false;
  }
  const a = Buffer.from(tokenPinSig, 'utf8');
  const b = Buffer.from(expectedPinSig, 'utf8');
  if (a.length !== b.length) {
    return false;
  }
  return timingSafeEqual(a, b);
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

export function signAdminTokenWithSecret(payload: AdminTokenPayload, secret: string): string {
  return jwt.sign(payload, secret, {
    algorithm: 'HS256',
    expiresIn: ADMIN_SESSION_TTL_SECONDS,
    issuer: ADMIN_JWT_ISSUER,
    audience: ADMIN_JWT_AUDIENCE,
  });
}

export function verifyAdminTokenWithSecret(token: string, secret: string): AdminTokenPayload {
  try {
    const decoded = jwt.verify(token, secret, {
      algorithms: ['HS256'],
      issuer: ADMIN_JWT_ISSUER,
      audience: ADMIN_JWT_AUDIENCE,
    });
    if (
      typeof decoded !== 'object' ||
      decoded === null ||
      typeof (decoded as Record<string, unknown>).vendorId !== 'string' ||
      typeof (decoded as Record<string, unknown>).slug !== 'string' ||
      typeof (decoded as Record<string, unknown>).pinSig !== 'string'
    ) {
      throw new HttpError(401, 'Invalid session token', undefined, 'INVALID_SESSION');
    }

    const record = decoded as Record<string, string>;
    if (!record.vendorId || !record.slug || !record.pinSig) {
      throw new HttpError(401, 'Invalid session token', undefined, 'INVALID_SESSION');
    }

    return {
      vendorId: record.vendorId,
      slug: record.slug,
      pinSig: record.pinSig,
    };
  } catch (err) {
    if (err instanceof HttpError) {
      throw err;
    }
    throw new HttpError(401, 'Session expired. Please log in again.', undefined, 'SESSION_EXPIRED');
  }
}

export function signAdminToken(payload: AdminTokenPayload): string {
  return signAdminTokenWithSecret(payload, requireJwtSecret());
}

export function verifyAdminToken(token: string): AdminTokenPayload {
  return verifyAdminTokenWithSecret(token, requireJwtSecret());
}

/**
 * Loads vendor profile plus a derived non-sensitive `pinSig` for session
 * validation. Never exposes `admin_pin_hash` outside this module.
 */
export async function getVendorAuthContextBySlug(slug: string): Promise<VendorAuthContext | null> {
  const normalizedSlug = slug.trim().toLowerCase();

  const { data: vendorRow, error } = await supabase
    .from('vendors')
    .select(`${PUBLIC_VENDOR_COLUMNS}, admin_pin_hash`)
    .eq('slug', normalizedSlug)
    .maybeSingle();

  if (error) {
    console.error('[auth] Failed to load vendor auth context:', error);
    throw new HttpError(
      500,
      'Unable to verify your store session right now. Please try again.',
      undefined,
      'AUTH_LOOKUP_FAILED',
    );
  }

  if (!vendorRow) {
    return null;
  }

  const record = vendorRow as Record<string, unknown>;
  const pinHash = typeof record.admin_pin_hash === 'string' ? record.admin_pin_hash : '';
  const pinSig = pinHash ? computePinSignature(pinHash, requireJwtSecret()) : '';

  return {
    vendor: mapVendorRowToPublic(record),
    pinSig,
  };
}

export async function authenticateVendorPin(slug: string, pin: string): Promise<VendorAuthContext> {
  const normalizedSlug = slug.trim().toLowerCase();

  const { data: vendorRow, error } = await supabase
    .from('vendors')
    .select(`${PUBLIC_VENDOR_COLUMNS}, admin_pin_hash`)
    .eq('slug', normalizedSlug)
    .maybeSingle();

  if (error) {
    console.error('[auth] Failed to verify vendor credentials:', error);
    throw new HttpError(
      500,
      'Unable to sign in right now. Please try again in a moment.',
      undefined,
      'AUTH_VERIFY_FAILED',
    );
  }

  if (!vendorRow) {
    throw new HttpError(404, 'Store not found', undefined, 'STORE_NOT_FOUND');
  }

  const record = vendorRow as Record<string, unknown>;
  const pinHash = typeof record.admin_pin_hash === 'string' ? record.admin_pin_hash : '';

  const isMatch = pinHash ? await bcrypt.compare(pin, pinHash) : false;
  if (!isMatch) {
    throw new HttpError(401, 'Incorrect 6-digit PIN', undefined, 'INVALID_PIN');
  }

  const pinSig = computePinSignature(pinHash, requireJwtSecret());

  return {
    vendor: mapVendorRowToPublic(record),
    pinSig,
  };
}
