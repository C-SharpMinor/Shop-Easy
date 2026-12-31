import { MemoryRateLimiter, normalizeClientIp } from './rateLimiter.js';

export const MAX_FAILED_PIN_ATTEMPTS = 5;
export const MAX_STORE_FAILED_PIN_ATTEMPTS = 20;
export const PIN_RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;

export interface PinRateLimitStatus {
  allowed: boolean;
  retryAfterSeconds: number;
  scope?: 'ip' | 'store';
}

const ipSlugLimiter = new MemoryRateLimiter({
  maxRequests: MAX_FAILED_PIN_ATTEMPTS,
  windowMs: PIN_RATE_LIMIT_WINDOW_MS,
});

const storeAggregateLimiter = new MemoryRateLimiter({
  maxRequests: MAX_STORE_FAILED_PIN_ATTEMPTS,
  windowMs: PIN_RATE_LIMIT_WINDOW_MS,
});

export function buildPinRateLimitKey(ip: string | undefined, slug: string): string {
  const normalizedIp = normalizeClientIp(ip);
  const normalizedSlug = slug.trim().toLowerCase();
  return `${normalizedIp}:${normalizedSlug}`;
}

export function buildStorePinRateLimitKey(slug: string): string {
  return `store:${slug.trim().toLowerCase()}`;
}

export function checkPinRateLimit(key: string, now = Date.now()): PinRateLimitStatus {
  const status = ipSlugLimiter.peek(key, now);
  return {
    allowed: status.allowed,
    retryAfterSeconds: status.retryAfterSeconds,
    ...(status.allowed ? {} : { scope: 'ip' }),
  };
}

export function recordPinFailure(key: string, now = Date.now()): void {
  ipSlugLimiter.increment(key, now);
}

export function clearPinFailures(key: string): void {
  ipSlugLimiter.reset(key);
}

/**
 * Dual-layer PIN brute-force check:
 * 1. Per-(IP, slug): blocks after 5 failed attempts in 15 minutes.
 * 2. Per-slug aggregate: blocks distributed rotating-IP attempts after 20 failures in 15 minutes.
 */
export function checkPinAttemptAllowed(
  ip: string | undefined,
  slug: string,
  now = Date.now(),
): PinRateLimitStatus {
  const ipKey = buildPinRateLimitKey(ip, slug);
  const ipStatus = ipSlugLimiter.peek(ipKey, now);
  if (!ipStatus.allowed) {
    return {
      allowed: false,
      retryAfterSeconds: ipStatus.retryAfterSeconds,
      scope: 'ip',
    };
  }

  const storeKey = buildStorePinRateLimitKey(slug);
  const storeStatus = storeAggregateLimiter.peek(storeKey, now);
  if (!storeStatus.allowed) {
    return {
      allowed: false,
      retryAfterSeconds: storeStatus.retryAfterSeconds,
      scope: 'store',
    };
  }

  return { allowed: true, retryAfterSeconds: 0 };
}

export function recordFailedPinAttempt(
  ip: string | undefined,
  slug: string,
  now = Date.now(),
): void {
  ipSlugLimiter.increment(buildPinRateLimitKey(ip, slug), now);
  storeAggregateLimiter.increment(buildStorePinRateLimitKey(slug), now);
}

export function clearSuccessfulPinAttempt(ip: string | undefined, slug: string): void {
  ipSlugLimiter.reset(buildPinRateLimitKey(ip, slug));
  storeAggregateLimiter.reset(buildStorePinRateLimitKey(slug));
}
