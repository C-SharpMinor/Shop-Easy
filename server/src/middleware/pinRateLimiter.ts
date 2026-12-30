export const MAX_FAILED_PIN_ATTEMPTS = 5;
export const PIN_RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;

interface FailureRecord {
  count: number;
  resetAt: number;
}

export interface PinRateLimitStatus {
  allowed: boolean;
  retryAfterSeconds: number;
}

const failureStore = new Map<string, FailureRecord>();

function pruneExpiredEntries(now: number): void {
  if (failureStore.size <= 1000) {
    return;
  }
  for (const [key, record] of failureStore.entries()) {
    if (record.resetAt <= now) {
      failureStore.delete(key);
    }
  }
}

export function buildPinRateLimitKey(ip: string | undefined, slug: string): string {
  const normalizedIp = (ip || 'unknown').trim().toLowerCase();
  const normalizedSlug = slug.trim().toLowerCase();
  return `${normalizedIp}:${normalizedSlug}`;
}

export function checkPinRateLimit(key: string, now = Date.now()): PinRateLimitStatus {
  const record = failureStore.get(key);
  if (!record) {
    return { allowed: true, retryAfterSeconds: 0 };
  }

  if (record.resetAt <= now) {
    failureStore.delete(key);
    return { allowed: true, retryAfterSeconds: 0 };
  }

  if (record.count >= MAX_FAILED_PIN_ATTEMPTS) {
    const retryAfterSeconds = Math.max(1, Math.ceil((record.resetAt - now) / 1000));
    return { allowed: false, retryAfterSeconds };
  }

  return { allowed: true, retryAfterSeconds: 0 };
}

export function recordPinFailure(key: string, now = Date.now()): void {
  pruneExpiredEntries(now);

  const existing = failureStore.get(key);
  if (!existing || existing.resetAt <= now) {
    failureStore.set(key, {
      count: 1,
      resetAt: now + PIN_RATE_LIMIT_WINDOW_MS,
    });
    return;
  }

  failureStore.set(key, {
    count: existing.count + 1,
    resetAt: existing.resetAt,
  });
}

export function clearPinFailures(key: string): void {
  failureStore.delete(key);
}
