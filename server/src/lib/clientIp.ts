import { timingSafeEqual } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { HttpError } from '../middleware/errorHandler.js';

export const PROXY_SECRET_HEADER = 'x-shopeasy-proxy-secret';

const SAFE_IP_TOKEN_REGEX = /^[0-9a-fA-F:.]{2,64}$/;

export function normalizeIpToken(raw: string | undefined): string {
  const cleaned = (raw || '').trim().toLowerCase();
  if (!cleaned) {
    return 'unknown';
  }
  // Strip IPv4-mapped IPv6 prefix so ::ffff:1.2.3.4 and 1.2.3.4 share one bucket
  const stripped = cleaned.startsWith('::ffff:') ? cleaned.slice(7) : cleaned;
  return SAFE_IP_TOKEN_REGEX.test(stripped) ? stripped : 'unknown';
}

function parseForwardedChain(headerValue: string | undefined): string[] {
  if (!headerValue) {
    return [];
  }
  return headerValue
    .split(',')
    .map((entry) => normalizeIpToken(entry))
    .filter((ip) => ip !== 'unknown');
}

export function hasMatchingProxySecret(
  provided: string | undefined,
  expected: string | undefined,
): boolean {
  if (!provided || !expected) {
    return false;
  }
  const a = Buffer.from(provided.trim(), 'utf8');
  const b = Buffer.from(expected.trim(), 'utf8');
  if (a.length !== b.length) {
    return false;
  }
  return timingSafeEqual(a, b);
}

export interface ResolvedRequestIps {
  /** End-user IP (2nd-from-right XFF hop behind Vercel -> Railway in production, else peerIp). */
  clientIp: string;
  /** Unforgeable immediate proxy/socket peer IP seen by Express (`trust proxy = 1`). */
  peerIp: string;
}

/**
 * Resolves both the end-user `clientIp` behind a 2-hop proxy chain (Vercel `/api`
 * rewrite -> Railway ingress -> Express) and the unforgeable `peerIp` (`req.ip` at
 * hop 1), so rate limiters neither collapse all Vercel users into one Edge IP nor
 * allow unlimited `X-Forwarded-For` spoofing directly against the Railway origin.
 */
export function resolveRequestIps(req: Request, isTwoHopProduction: boolean): ResolvedRequestIps {
  const peerIp = normalizeIpToken(req.ip || req.socket?.remoteAddress);
  if (!isTwoHopProduction) {
    return { clientIp: peerIp, peerIp };
  }

  const chain = parseForwardedChain(req.get('x-forwarded-for'));
  if (chain.length >= 2) {
    return {
      clientIp: chain[chain.length - 2],
      peerIp: chain[chain.length - 1] || peerIp,
    };
  }

  return { clientIp: peerIp, peerIp };
}

/**
 * Optional origin-lock middleware: when `PROXY_SHARED_SECRET` is configured, blocks
 * direct internet requests to the Railway origin that did not pass through the
 * trusted edge proxy (allowing `/api/health` for platform container health probes).
 */
export function createProxySecretGuardMiddleware(expectedSecret: string | undefined) {
  const trimmedSecret = expectedSecret?.trim();

  return function proxySecretGuard(req: Request, _res: Response, next: NextFunction): void {
    if (!trimmedSecret || req.path === '/api/health') {
      next();
      return;
    }

    const provided = req.get(PROXY_SECRET_HEADER);
    if (!hasMatchingProxySecret(provided, trimmedSecret)) {
      next(
        new HttpError(
          403,
          'Direct origin access is disabled. Please use the official ShopEasy domain.',
          undefined,
          'DIRECT_ORIGIN_BLOCKED',
        ),
      );
      return;
    }

    next();
  };
}
