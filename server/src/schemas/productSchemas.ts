import { z } from 'zod';
import { slugParamSchema } from './orderSchemas.js';

export const productIdParamSchema = slugParamSchema.extend({
  productId: z.uuid('Invalid product ID'),
});

const priceNgnSchema = z
  .number({ error: 'Price must be a valid whole number in Naira' })
  .int('Price must be a whole number in Naira')
  .min(0, 'Price cannot be negative')
  .max(100_000_000, 'Price is too high');

const sortOrderSchema = z
  .number({ error: 'Display order must be a whole number' })
  .int('Display order must be a whole number')
  .min(-1000, 'Display order is too low')
  .max(10000, 'Display order is too high');

const optionalImageUrlSchema = z
  .union([z.string(), z.null()])
  .optional()
  .transform((value) => {
    if (value === undefined) {
      return undefined;
    }
    if (value === null) {
      return null;
    }
    const trimmed = value.trim();
    return trimmed.length === 0 ? null : trimmed;
  })
  .refine((value) => {
    if (value === undefined || value === null) {
      return true;
    }
    if (value.length > 2048) {
      return false;
    }
    try {
      const parsed = new URL(value);
      return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch {
      return false;
    }
  }, 'Image URL must be a valid http(s) link');

export const createProductBodySchema = z.object({
  name: z.string().trim().min(1, 'Product name is required').max(140, 'Product name is too long'),
  category: z.string().trim().min(1, 'Category is required').max(60, 'Category is too long'),
  price_ngn: priceNgnSchema,
  image_url: optionalImageUrlSchema.transform((value) => value ?? null),
  in_stock: z.boolean().optional().default(true),
  sort_order: sortOrderSchema.optional().default(0),
});

export const updateProductBodySchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'Product name is required')
      .max(140, 'Product name is too long')
      .optional(),
    category: z
      .string()
      .trim()
      .min(1, 'Category is required')
      .max(60, 'Category is too long')
      .optional(),
    price_ngn: priceNgnSchema.optional(),
    image_url: optionalImageUrlSchema,
    in_stock: z.boolean().optional(),
    sort_order: sortOrderSchema.optional(),
  })
  .refine(
    (payload) => Object.values(payload).some((value) => value !== undefined),
    'Provide at least one product field to update',
  );

export type CreateProductBody = z.infer<typeof createProductBodySchema>;
export type UpdateProductBody = z.infer<typeof updateProductBodySchema>;
