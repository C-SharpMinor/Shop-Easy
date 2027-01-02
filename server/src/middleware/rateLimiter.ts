import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import { normalizeIpToken, resolveRequestIps } from '../lib/clientIp.js';
import { HttpError } from './errorHandler.js';

export interface RateLimitWindowRecord {
  count: number;
  resetAt: number;
}

export interface RateLimitCheckResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export interface MemoryRateLimiterOptions {
  maxRequests: number;
  windowMs: number;
  maxKeys?: number;
}

const DEFAULT_MAX_KEYS = 10_000;

/**
 * Bounded-memory fixed-window rate limiter.
 * Evicts expired entries first, then oldest keys if the hard cap is reached,
 * preventing unbounded heap growth under sprayed-IP traffic.
 */
export class MemoryRateLimiter {
  private readonly store = new Map<string, RateLimitWindowRecord>();
  private readonly maxRequests: number;
  private readonly windowMs: number;
  private readonly maxKeys: number;

  constructor(options: MemoryRateLimiterOptions) {
    this.maxRequests = Math.max(1, options.maxRequests);
    this.windowMs = Math.max(1_000, options.windowMs);
    this.maxKeys = Math.max(100, options.maxKeys ?? DEFAULT_MAX_KEYS);
  }

  get size(): number {
    return this.store.size;
  }

  private pruneIfNeeded(now: number): void {
    if (this.store.size < this.maxKeys) {
      return;
    }

    for (const [key, record] of this.store.entries()) {
      if (record.resetAt <= now) {
        this.store.delete(key);
      }
    }

    // If still at or above maxKeys with live entries, evict oldest entries (Map preserves insertion order)
    while (this.store.size >= this.maxKeys) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey === undefined) {
        break;
      }
      this.store.delete(oldestKey);
    }
  }

  peek(key: string, now = Date.now()): RateLimitCheckResult {
    const record = this.store.get(key);
    if (!record) {
      return { allowed: true, remaining: this.maxRequests, retryAfterSeconds: 0 };
    }

    if (record.resetAt <= now) {
      this.store.delete(key);
      return { allowed: true, remaining: this.maxRequests, retryAfterSeconds: 0 };
    }

    if (record.count >= this.maxRequests) {
      const retryAfterSeconds = Math.max(1, Math.ceil((record.resetAt - now) / 1000));
      return { allowed: false, remaining: 0, retryAfterSeconds };
    }

    return {
      allowed: true,
      remaining: Math.max(0, this.maxRequests - record.count),
      retryAfterSeconds: 0,
    };
  }

  consume(key: string, now = Date.now()): RateLimitCheckResult {
    const existing = this.store.get(key);

    if (!existing || existing.resetAt <= now) {
      if (existing) {
        this.store.delete(key);
      }
      this.pruneIfNeeded(now);
      this.store.set(key, {
        count: 1,
        resetAt: now + this.windowMs,
      });
      return {
        allowed: true,
        remaining: Math.max(0, this.maxRequests - 1),
        retryAfterSeconds: 0,
      };
    }

    if (existing.count >= this.maxRequests) {
      const retryAfterSeconds = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
      return { allowed: false, remaining: 0, retryAfterSeconds };
    }

    const nextCount = existing.count + 1;
    this.store.set(key, {
      count: nextCount,
      resetAt: existing.resetAt,
    });

    return {
      allowed: true,
      remaining: Math.max(0, this.maxRequests - nextCount),
      retryAfterSeconds: 0,
    };
  }

  increment(key: string, now = Date.now()): void {
    const existing = this.store.get(key);
    if (!existing || existing.resetAt <= now) {
      if (existing) {
        this.store.delete(key);
      }
      this.pruneIfNeeded(now);
      this.store.set(key, {
        count: 1,
        resetAt: now + this.windowMs,
      });
      return;
    }

    this.store.set(key, {
      count: existing.count + 1,
      resetAt: existing.resetAt,
    });
  }

  reset(key: string): void {
    this.store.delete(key);
  }

  clearAll(): void {
    this.store.clear();
  }
}

export function normalizeClientIp(ip: string | undefined): string {
  return normalizeIpToken(ip);
}

export function formatRetryAfterMessage(retryAfterSeconds: number, actionLabel: string): string {
  if (retryAfterSeconds < 60) {
    return `Too many ${actionLabel}. Please wait ${retryAfterSeconds} second${retryAfterSeconds === 1 ? '' : 's'} and try again.`;
  }
  const minutes = Math.max(1, Math.ceil(retryAfterSeconds / 60));
  return `Too many ${actionLabel}. Please try again in ${minutes} minute${minutes === 1 ? '' : 's'}.`;
}

export interface RateLimitRule {
  limiter: MemoryRateLimiter;
  keyFn: (req: Request, res: Response) => string | null;
  actionLabel: string;
}

/**
 * Checks all configured rate-limit buckets before consuming any, so a rejected
 * request does not unfairly inflate secondary buckets. Rules returning `null`
 * keys are skipped (e.g. when `peerIp === clientIp`).
 */
export function createMultiBucketRateLimitMiddleware(rules: RateLimitRule[]) {
  return function rateLimitMiddleware(req: Request, res: Response, next: NextFunction): void {
    const now = Date.now();
    const resolvedKeys: Array<{ rule: RateLimitRule; key: string }> = [];

    for (const rule of rules) {
      const key = rule.keyFn(req, res);
      if (key) {
        resolvedKeys.push({ rule, key });
      }
    }

    for (const { rule, key } of resolvedKeys) {
      const status = rule.limiter.peek(key, now);
      if (!status.allowed) {
        res.setHeader('Retry-After', String(status.retryAfterSeconds));
        next(
          new HttpError(
            429,
            formatRetryAfterMessage(status.retryAfterSeconds, rule.actionLabel),
            undefined,
            'RATE_LIMITED',
          ),
        );
        return;
      }
    }

    for (const { rule, key } of resolvedKeys) {
      rule.limiter.consume(key, now);
    }

    next();
  };
}

function getIps(req: Request) {
  return resolveRequestIps(req, env.NODE_ENV === 'production');
}

function getNormalizedSlugParam(req: Request): string {
  return String(req.params.slug ?? '')
    .trim()
    .toLowerCase()
    .slice(0, 80);
}

// Preconfigured application rate limiters
const healthIpLimiter = new MemoryRateLimiter({
  maxRequests: 60,
  windowMs: 60 * 1000,
});

const publicStoreClientIpLimiter = new MemoryRateLimiter({
  maxRequests: 120,
  windowMs: 60 * 1000,
});

const publicStorePeerIpLimiter = new MemoryRateLimiter({
  maxRequests: 450,
  windowMs: 60 * 1000,
});

const publicOrderClientIpLimiter = new MemoryRateLimiter({
  maxRequests: 12,
  windowMs: 15 * 60 * 1000,
});

const publicOrderPeerIpLimiter = new MemoryRateLimiter({
  maxRequests: 45,
  windowMs: 15 * 60 * 1000,
});

const publicOrderValidSlugLimiter = new MemoryRateLimiter({
  maxRequests: 120,
  windowMs: 15 * 60 * 1000,
});

const adminUploadShortBurstLimiter = new MemoryRateLimiter({
  maxRequests: 15,
  windowMs: 10 * 60 * 1000,
});

const adminUploadHourlyLimiter = new MemoryRateLimiter({
  maxRequests: 40,
  windowMs: 60 * 60 * 1000,
});

export const healthCheckRateLimit = createMultiBucketRateLimitMiddleware([
  {
    limiter: healthIpLimiter,
    keyFn: (req) => `health:peer:${getIps(req).peerIp}`,
    actionLabel: 'health check requests',
  },
]);

export const publicStoreReadRateLimit = createMultiBucketRateLimitMiddleware([
  {
    limiter: publicStoreClientIpLimiter,
    keyFn: (req) => `store:client:${getIps(req).clientIp}`,
    actionLabel: 'storefront requests',
  },
  {
    limiter: publicStorePeerIpLimiter,
    keyFn: (req) => {
      const { clientIp, peerIp } = getIps(req);
      return peerIp !== clientIp ? `store:peer:${peerIp}` : null;
    },
    actionLabel: 'storefront requests',
  },
]);

/**
 * Per-IP pre-validation guard on `POST /api/stores/:slug/orders`.
 * Scoped per `(ip, slug)` so traffic on one vendor store never starves other
 * stores, and paired with an outer `peerIp` cap to bound direct-to-origin XFF spoofing.
 */
export const publicOrderCreateRateLimit = createMultiBucketRateLimitMiddleware([
  {
    limiter: publicOrderClientIpLimiter,
    keyFn: (req) => `order:client:${getIps(req).clientIp}:${getNormalizedSlugParam(req)}`,
    actionLabel: 'order attempts from this device',
  },
  {
    limiter: publicOrderPeerIpLimiter,
    keyFn: (req) => {
      const { clientIp, peerIp } = getIps(req);
      return peerIp !== clientIp
        ? `order:peer:${peerIp}:${getNormalizedSlugParam(req)}`
        : null;
    },
    actionLabel: 'order attempts',
  },
]);

/**
 * Consumes a per-store order slot ONLY after the request payload has passed
 * Zod schema validation, preventing malformed `{}` spam from exhausting a
 * vendor's store-wide checkout quota during an Instagram/WhatsApp drop.
 */
export function enforceValidStoreOrderRateLimit(slug: string, res: Response): void {
  const key = `order:valid-slug:${slug.trim().toLowerCase()}`;
  const status = publicOrderValidSlugLimiter.consume(key);
  if (!status.allowed) {
    res.setHeader('Retry-After', String(status.retryAfterSeconds));
    throw new HttpError(
      429,
      formatRetryAfterMessage(status.retryAfterSeconds, 'orders to this store right now'),
      undefined,
      'RATE_LIMITED',
    );
  }
}

export const adminImageUploadRateLimit = createMultiBucketRateLimitMiddleware([
  {
    limiter: adminUploadShortBurstLimiter,
    keyFn: (req, res) => {
      const vendor = res.locals.adminVendor as { id?: string } | undefined;
      return `upload:10m:vendor:${vendor?.id || getIps(req).clientIp}`;
    },
    actionLabel: 'image uploads',
  },
  {
    limiter: adminUploadHourlyLimiter,
    keyFn: (req, res) => {
      const vendor = res.locals.adminVendor as { id?: string } | undefined;
      return `upload:1h:vendor:${vendor?.id || getIps(req).clientIp}`;
    },
    actionLabel: 'hourly image uploads for this store',
  },
]);
