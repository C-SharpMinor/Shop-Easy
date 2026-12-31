import type { NextFunction, Request, Response } from 'express';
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
  return (ip || 'unknown').trim().toLowerCase();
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
  keyFn: (req: Request, res: Response) => string;
  actionLabel: string;
}

/**
 * Checks all configured rate-limit buckets before consuming any, so a rejected
 * request does not unfairly inflate secondary buckets.
 */
export function createMultiBucketRateLimitMiddleware(rules: RateLimitRule[]) {
  return function rateLimitMiddleware(req: Request, res: Response, next: NextFunction): void {
    const now = Date.now();
    const resolvedKeys = rules.map((rule) => ({
      rule,
      key: rule.keyFn(req, res),
    }));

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

// Preconfigured application rate limiters
const publicStoreIpLimiter = new MemoryRateLimiter({
  maxRequests: 120,
  windowMs: 60 * 1000,
});

const publicOrderIpLimiter = new MemoryRateLimiter({
  maxRequests: 10,
  windowMs: 15 * 60 * 1000,
});

const publicOrderSlugLimiter = new MemoryRateLimiter({
  maxRequests: 40,
  windowMs: 15 * 60 * 1000,
});

const adminUploadVendorLimiter = new MemoryRateLimiter({
  maxRequests: 25,
  windowMs: 10 * 60 * 1000,
});

export const publicStoreReadRateLimit = createMultiBucketRateLimitMiddleware([
  {
    limiter: publicStoreIpLimiter,
    keyFn: (req) => `store:ip:${normalizeClientIp(req.ip)}`,
    actionLabel: 'storefront requests',
  },
]);

export const publicOrderCreateRateLimit = createMultiBucketRateLimitMiddleware([
  {
    limiter: publicOrderIpLimiter,
    keyFn: (req) => `order:ip:${normalizeClientIp(req.ip)}`,
    actionLabel: 'order attempts from this device',
  },
  {
    limiter: publicOrderSlugLimiter,
    keyFn: (req) => `order:slug:${String(req.params.slug ?? '').trim().toLowerCase()}`,
    actionLabel: 'orders to this store right now',
  },
]);

export const adminImageUploadRateLimit = createMultiBucketRateLimitMiddleware([
  {
    limiter: adminUploadVendorLimiter,
    keyFn: (req, res) => {
      const vendor = res.locals.adminVendor as { id?: string } | undefined;
      return `upload:vendor:${vendor?.id || normalizeClientIp(req.ip)}`;
    },
    actionLabel: 'image uploads',
  },
]);
