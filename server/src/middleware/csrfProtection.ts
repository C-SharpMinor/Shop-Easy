import type { NextFunction, Request, Response } from 'express';
import { HttpError } from './errorHandler.js';

export const CSRF_HEADER_NAME = 'x-requested-with';
export const CSRF_HEADER_VALUE = 'ShopEasy';

const SAFE_HTTP_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
const ADMIN_PATH_PATTERN = /\/admin(?:\/|$)/i;

function normalizeOrigin(raw: string | undefined): string | null {
  if (!raw) {
    return null;
  }
  const trimmed = raw.trim();
  if (!trimmed || trimmed === 'null') {
    return 'null';
  }
  try {
    return new URL(trimmed).origin.toLowerCase();
  } catch {
    return 'invalid';
  }
}

export function isAdminRoutePath(pathname: string): boolean {
  return ADMIN_PATH_PATTERN.test(pathname);
}

/**
 * Enforces CSRF protection for state-changing requests:
 * 1. Validates Origin (or Referer origin) against configured allowedOrigins when present.
 * 2. Requires a custom `X-Requested-With: ShopEasy` header on all `/admin/*` mutations,
 *    blocking cross-site simple HTML form posts (including multipart uploads & logout)
 *    even when `COOKIE_SAME_SITE=none`.
 */
export function createCsrfProtectionMiddleware(allowedOrigins: string[]) {
  const allowedOriginSet = new Set(
    allowedOrigins
      .map((origin) => normalizeOrigin(origin))
      .filter((origin): origin is string => Boolean(origin && origin !== 'invalid' && origin !== 'null')),
  );

  return function csrfProtection(req: Request, _res: Response, next: NextFunction): void {
    if (SAFE_HTTP_METHODS.has(req.method.toUpperCase())) {
      next();
      return;
    }

    const originHeader = req.get('origin');
    const refererHeader = req.get('referer');

    if (originHeader !== undefined) {
      const normalized = normalizeOrigin(originHeader);
      if (!normalized || !allowedOriginSet.has(normalized)) {
        next(
          new HttpError(
            403,
            'Cross-site request blocked. Please use the official ShopEasy storefront.',
            undefined,
            'CSRF_ORIGIN_BLOCKED',
          ),
        );
        return;
      }
    } else if (refererHeader !== undefined) {
      const normalizedReferer = normalizeOrigin(refererHeader);
      if (!normalizedReferer || !allowedOriginSet.has(normalizedReferer)) {
        next(
          new HttpError(
            403,
            'Cross-site request blocked. Please use the official ShopEasy storefront.',
            undefined,
            'CSRF_REFERER_BLOCKED',
          ),
        );
        return;
      }
    }

    if (isAdminRoutePath(req.path)) {
      const customHeader = req.get(CSRF_HEADER_NAME)?.trim().toLowerCase();
      if (customHeader !== CSRF_HEADER_VALUE.toLowerCase()) {
        next(
          new HttpError(
            403,
            'Security verification failed. Please refresh the page and try again.',
            undefined,
            'CSRF_HEADER_MISSING',
          ),
        );
        return;
      }
    }

    next();
  };
}
