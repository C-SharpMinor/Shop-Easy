import type { NextFunction, Request, Response } from 'express';

/**
 * Applies defensive HTTP security headers on all API responses without
 * requiring extra runtime dependencies.
 */
export function applySecurityHeaders(res: Response, isProduction: boolean): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');

  if (isProduction) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
}

export function createSecurityHeadersMiddleware(isProduction: boolean) {
  return function securityHeaders(_req: Request, res: Response, next: NextFunction): void {
    applySecurityHeaders(res, isProduction);
    next();
  };
}

/**
 * Prevents browsers and mobile proxies from caching authenticated admin API
 * responses containing buyer phone numbers, delivery addresses, or store settings.
 */
export function noStoreAdminHeaders(_req: Request, res: Response, next: NextFunction): void {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  next();
}
