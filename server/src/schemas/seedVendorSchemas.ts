import { z } from 'zod';
import { normalizeWhatsAppDigits } from '../../../shared/delivery.js';
import type { DeliveryZone } from '../../../shared/types.js';
import { isAllowedExternalImageUrl } from '../lib/inputSanitize.js';
import { PIN_REGEX } from './authSchemas.js';
import {
  DEFAULT_ORDER_NOTES_PLACEHOLDER,
  normalizeHexAccentColor,
} from './settingsSchemas.js';

const UNSAFE_SCHEME_REGEX = /^[a-z][a-z0-9+.-]+:/i;
const REPEATED_DIGIT_PIN_REGEX = /^(\d)\1{5}$/;
const COMMON_WEAK_PINS = new Set([
  '123456',
  '654321',
  '012345',
  '543210',
  '123123',
  '112233',
  '121212',
  '000123',
]);

export function isWeakAdminPin(pin: string): boolean {
  const trimmed = pin.trim();
  return REPEATED_DIGIT_PIN_REGEX.test(trimmed) || COMMON_WEAK_PINS.has(trimmed);
}

/**
 * Returns true if the string is a valid `https://` URL (or `http://localhost` for dev).
 */
export function isHttpImageUrl(value: string): boolean {
  return isAllowedExternalImageUrl(value);
}

/**
 * Allows either an `http(s)` URL or a local file path (rejecting unsafe URI schemes
 * such as `javascript:` or `data:`).
 */
export function isSafeImageReference(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 2048) {
    return false;
  }
  if (isHttpImageUrl(trimmed)) {
    return true;
  }
  // Reject explicit URI schemes (e.g. javascript:, data:, ftp:, file:) while allowing
  // relative paths (./img.jpg) and single-letter Windows drive paths (C:\img.jpg).
  return !UNSAFE_SCHEME_REGEX.test(trimmed);
}

const seedImageRefSchema = z
  .union([z.string(), z.null()])
  .optional()
  .transform((value) => {
    if (value === undefined || value === null) {
      return null;
    }
    const trimmed = value.trim();
    return trimmed.length === 0 ? null : trimmed;
  })
  .refine(
    (value) => value === null || isSafeImageReference(value),
    'Image must be a valid http(s) URL or a local image file path',
  );

const seedDeliveryZoneSchema = z.object({
  label: z
    .string()
    .trim()
    .min(1, 'Delivery zone label is required')
    .max(100, 'Delivery zone label is too long'),
  fee: z
    .number({ error: 'Delivery fee must be a whole number in Naira' })
    .int('Delivery fee must be a whole number in Naira')
    .min(0, 'Delivery fee cannot be negative')
    .max(10_000_000, 'Delivery fee is too high'),
});

const seedProductSchema = z.object({
  name: z.string().trim().min(1, 'Product name is required').max(140, 'Product name is too long'),
  category: z.string().trim().min(1, 'Category is required').max(60, 'Category is too long'),
  price_ngn: z
    .number({ error: 'price_ngn must be a whole number in Naira' })
    .int('price_ngn must be a whole number in Naira')
    .min(0, 'price_ngn cannot be negative')
    .max(100_000_000, 'price_ngn is too high'),
  image_url: seedImageRefSchema,
  in_stock: z.boolean().optional().default(true),
  sort_order: z
    .number({ error: 'sort_order must be an integer' })
    .int('sort_order must be an integer')
    .min(-1000, 'sort_order is too low')
    .max(10000, 'sort_order is too high')
    .optional(),
});

export interface ValidatedSeedProduct {
  name: string;
  category: string;
  price_ngn: number;
  image_url: string | null;
  in_stock: boolean;
  sort_order: number;
}

export interface ValidatedVendorSeed {
  slug: string;
  name: string;
  whatsapp_number: string;
  admin_pin: string;
  accent_color: string;
  logo_url: string | null;
  delivery_zones: DeliveryZone[];
  bank_details: string;
  order_notes_placeholder: string;
  products: ValidatedSeedProduct[];
}

export function createVendorSeedSchema(options?: { allowWeakPin?: boolean }) {
  const allowWeakPin = Boolean(options?.allowWeakPin);

  return z
    .object({
      slug: z
        .string()
        .trim()
        .toLowerCase()
        .min(2, 'slug must be at least 2 characters')
        .max(80, 'slug is too long')
        .regex(/^[a-z0-9-]+$/, 'slug may only contain lowercase letters, numbers, and hyphens'),
      name: z.string().trim().min(2, 'Store name must be at least 2 characters').max(120),
      whatsapp_number: z
        .string()
        .trim()
        .transform((value) => normalizeWhatsAppDigits(value))
        .refine(
          (digits) => digits.length >= 10 && digits.length <= 15,
          'whatsapp_number must contain 10–15 digits (e.g. 2348091234567 or 08091234567)',
        ),
      admin_pin: z
        .string()
        .trim()
        .regex(PIN_REGEX, 'admin_pin must be exactly 6 digits')
        .refine(
          (pin) => allowWeakPin || !isWeakAdminPin(pin),
          'admin_pin is too easy to guess (avoid repeating digits like 000000 or sequences like 123456)',
        ),
      accent_color: z
        .string()
        .trim()
        .optional()
        .default('#111827')
        .refine(
          (value) => normalizeHexAccentColor(value) !== null,
          'accent_color must be a valid hex color (e.g. #9a3412)',
        )
        .transform((value) => normalizeHexAccentColor(value)!),
      logo_url: seedImageRefSchema,
      delivery_zones: z
        .array(seedDeliveryZoneSchema)
        .max(30, 'Maximum of 30 delivery zones allowed')
        .optional()
        .default([])
        .refine((zones) => {
          const seen = new Set<string>();
          for (const zone of zones) {
            const normalized = zone.label.toLowerCase();
            if (seen.has(normalized)) {
              return false;
            }
            seen.add(normalized);
          }
          return true;
        }, 'delivery_zones must have unique labels'),
      bank_details: z.string().trim().max(600).optional().default(''),
      order_notes_placeholder: z
        .string()
        .trim()
        .max(160)
        .optional()
        .transform((value) =>
          value && value.length > 0 ? value : DEFAULT_ORDER_NOTES_PLACEHOLDER,
        ),
      products: z
        .array(seedProductSchema)
        .min(1, 'At least one product is required')
        .max(200, 'Maximum of 200 products per seed file')
        .refine((products) => {
          const seen = new Set<string>();
          for (const product of products) {
            const normalized = product.name.toLowerCase();
            if (seen.has(normalized)) {
              return false;
            }
            seen.add(normalized);
          }
          return true;
        }, 'products must have unique names within a store'),
    })
    .transform(
      (parsed): ValidatedVendorSeed => ({
        ...parsed,
        products: parsed.products.map((product, index) => ({
          ...product,
          sort_order: product.sort_order ?? index + 1,
        })),
      }),
    );
}

export const vendorSeedSchema = createVendorSeedSchema();

export const seedFileSchema = z
  .union([vendorSeedSchema, z.array(vendorSeedSchema).min(1).max(50)])
  .transform((value): ValidatedVendorSeed[] => (Array.isArray(value) ? value : [value]));
