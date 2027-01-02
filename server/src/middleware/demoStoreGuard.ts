import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import type { UpdateProductBody } from '../schemas/productSchemas.js';
import { HttpError } from './errorHandler.js';

const MIN_DEMO_PRICE_NGN = 500;
const MAX_DEMO_PRICE_NGN = 500_000;

export function isProtectedDemoSlug(slug: string | string[] | undefined): boolean {
  if (typeof slug !== 'string' || !slug) {
    return false;
  }
  return env.protectedDemoSlugs.includes(slug.trim().toLowerCase());
}

/**
 * Blocks high-risk mutations (file uploads, bank/WhatsApp settings edits,
 * catalog additions/deletions) on publicly shared demo stores (`demo-scents`
 * in production) while keeping interactive stock & price previews functional.
 */
export function blockProtectedDemoMutation(actionLabel: string) {
  return function demoMutationGuard(req: Request, _res: Response, next: NextFunction): void {
    if (isProtectedDemoSlug(req.params.slug)) {
      next(
        new HttpError(
          403,
          `${actionLabel} is disabled on the public demo store so every visitor sees a clean preview.`,
          undefined,
          'DEMO_STORE_PROTECTED',
        ),
      );
      return;
    }
    next();
  };
}

/**
 * On protected public demo stores, allows harmless `in_stock` toggles and
 * realistic Naira `price_ngn` edits while blocking changes to `name`,
 * `category`, `image_url`, or `sort_order`.
 */
export function assertAllowedDemoProductPatch(slug: string, body: UpdateProductBody): void {
  if (!isProtectedDemoSlug(slug)) {
    return;
  }

  if (
    body.name !== undefined ||
    body.category !== undefined ||
    body.image_url !== undefined ||
    body.sort_order !== undefined
  ) {
    throw new HttpError(
      403,
      'Product names, photos, and categories are locked on the public demo store. You can still test live stock toggles and inline Naira price updates.',
      undefined,
      'DEMO_STORE_PROTECTED',
    );
  }

  if (
    body.price_ngn !== undefined &&
    (body.price_ngn < MIN_DEMO_PRICE_NGN || body.price_ngn > MAX_DEMO_PRICE_NGN)
  ) {
    throw new HttpError(
      400,
      'Demo store sample prices must stay between ₦500 and ₦500,000.',
      undefined,
      'DEMO_PRICE_OUT_OF_RANGE',
    );
  }
}
