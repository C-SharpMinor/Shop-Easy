import { MemoryRateLimiter, normalizeClientIp } from './rateLimiter.js';

export const MAX_FAILED_PIN_ATTEMPTS = 5;
export const MAX_IP_ATTEMPTS_UNDER_STORE_ATTACK = 2;
export const MAX_PEER_IP_FAILED_PIN_ATTEMPTS = 60;
export const MAX_STORE_FAILED_PIN_ATTEMPTS = 20;
export const STORE_ATTACK_THROTTLE_MS = 1_200;
export const PIN_RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;

export interface PinRateLimitStatus {
  allowed: boolean;
  retryAfterSeconds: number;
  scope?: 'ip' | 'store';
  throttleMs?: number;
}

const ipSlugLimiter = new MemoryRateLimiter({
  maxRequests: MAX_FAILED_PIN_ATTEMPTS,
  windowMs: PIN_RATE_LIMIT_WINDOW_MS,
});

const ipUnderAttackSlugLimiter = new MemoryRateLimiter({
  maxRequests: MAX_IP_ATTEMPTS_UNDER_STORE_ATTACK,
  windowMs: PIN_RATE_LIMIT_WINDOW_MS,
});

const peerIpSlugLimiter = new MemoryRateLimiter({
  maxRequests: MAX_PEER_IP_FAILED_PIN_ATTEMPTS,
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

export function buildPeerPinRateLimitKey(peerIp: string | undefined, slug: string): string {
  const normalizedPeerIp = normalizeClientIp(peerIp);
  const normalizedSlug = slug.trim().toLowerCase();
  return `peer:${normalizedPeerIp}:${normalizedSlug}`;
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
 * Multi-layer PIN brute-force defense without allowing third-party vendor lockout DoS:
 * 1. Per-(clientIp, slug): blocks after 5 failed attempts in 15 minutes.
 * 2. Outer per-(peerIp, slug): blocks after 15 failed attempts in 15 minutes when
 *    `peerIp !== clientIp`, bounding direct-to-origin `X-Forwarded-For` spoofing.
 * 3. Store-wide anomaly shield (`>= 20` failures across `:slug` in 15m): tightens
 *    new/rotating IPs to 2 attempts + 1.2s delay instead of hard-blocking clean IPs,
 *    so the real store owner can still unlock their portal with the valid PIN.
 */
export function checkPinAttemptAllowed(
  clientIp: string | undefined,
  slug: string,
  now = Date.now(),
  peerIp?: string,
): PinRateLimitStatus {
  const ipKey = buildPinRateLimitKey(clientIp, slug);
  const ipStatus = ipSlugLimiter.peek(ipKey, now);
  if (!ipStatus.allowed) {
    return {
      allowed: false,
      retryAfterSeconds: ipStatus.retryAfterSeconds,
      scope: 'ip',
    };
  }

  const normalizedClient = normalizeClientIp(clientIp);
  const normalizedPeer = peerIp ? normalizeClientIp(peerIp) : normalizedClient;
  if (normalizedPeer !== normalizedClient) {
    const peerStatus = peerIpSlugLimiter.peek(buildPeerPinRateLimitKey(normalizedPeer, slug), now);
    if (!peerStatus.allowed) {
      return {
        allowed: false,
        retryAfterSeconds: peerStatus.retryAfterSeconds,
        scope: 'ip',
      };
    }
  }

  const storeKey = buildStorePinRateLimitKey(slug);
  const storeStatus = storeAggregateLimiter.peek(storeKey, now);
  if (!storeStatus.allowed) {
    const strictIpStatus = ipUnderAttackSlugLimiter.peek(ipKey, now);
    if (!strictIpStatus.allowed) {
      return {
        allowed: false,
        retryAfterSeconds: Math.max(
          strictIpStatus.retryAfterSeconds,
          storeStatus.retryAfterSeconds,
        ),
        scope: 'store',
      };
    }

    return {
      allowed: true,
      retryAfterSeconds: 0,
      throttleMs: STORE_ATTACK_THROTTLE_MS,
    };
  }

  return { allowed: true, retryAfterSeconds: 0 };
}

export function recordFailedPinAttempt(
  clientIp: string | undefined,
  slug: string,
  now = Date.now(),
  peerIp?: string,
): void {
  const ipKey = buildPinRateLimitKey(clientIp, slug);
  ipSlugLimiter.increment(ipKey, now);
  ipUnderAttackSlugLimiter.increment(ipKey, now);

  const normalizedClient = normalizeClientIp(clientIp);
  const normalizedPeer = peerIp ? normalizeClientIp(peerIp) : normalizedClient;
  if (normalizedPeer !== normalizedClient) {
    peerIpSlugLimiter.increment(buildPeerPinRateLimitKey(normalizedPeer, slug), now);
  }

  storeAggregateLimiter.increment(buildStorePinRateLimitKey(slug), now);
}

export function clearSuccessfulPinAttempt(clientIp: string | undefined, slug: string): void {
  const ipKey = buildPinRateLimitKey(clientIp, slug);
  ipSlugLimiter.reset(ipKey);
  ipUnderAttackSlugLimiter.reset(ipKey);
}
