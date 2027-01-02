import { z } from 'zod';
import { normalizeWhatsAppDigits } from '../../../shared/delivery.js';
import { env } from '../config/env.js';
import {
  isAllowedExternalImageUrl,
  sanitizeMultiLineText,
  sanitizeSingleLineText,
} from '../lib/inputSanitize.js';

export const DEFAULT_ORDER_NOTES_PLACEHOLDER = 'Add any delivery instructions or notes';

const HEX_6_REGEX = /^#[0-9a-f]{6}$/i;
const HEX_3_REGEX = /^#[0-9a-f]{3}$/i;

/**
 * Validates and normalizes `#RGB` or `#RRGGBB` hex colors to lowercase `#rrggbb`.
 */
export function normalizeHexAccentColor(value: string): string | null {
  const trimmed = value.trim();
  if (HEX_6_REGEX.test(trimmed)) {
    return trimmed.toLowerCase();
  }
  if (HEX_3_REGEX.test(trimmed)) {
    const [, r, g, b] = trimmed;
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
  }
  return null;
}

const optionalLogoUrlSchema = z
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
    return isAllowedExternalImageUrl(value, {
      allowLocalDevHttp: env.NODE_ENV !== 'production',
    });
  }, 'Logo URL must be a valid https:// link');

const deliveryZoneSchema = z.object({
  label: z
    .string()
    .transform((value) => sanitizeSingleLineText(value))
    .pipe(
      z
        .string()
        .min(1, 'Delivery zone label is required')
        .max(100, 'Delivery zone label must be 100 characters or less'),
    ),
  fee: z
    .number({ error: 'Delivery fee must be a whole number in Naira' })
    .int('Delivery fee must be a whole number in Naira')
    .min(0, 'Delivery fee cannot be negative')
    .max(10_000_000, 'Delivery fee is too high'),
});

const deliveryZonesSchema = z
  .array(deliveryZoneSchema)
  .max(30, 'You can configure up to 30 delivery zones')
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
  }, 'Each delivery zone must have a unique name');

export const updateVendorSettingsBodySchema = z
  .object({
    name: z
      .string()
      .transform((value) => sanitizeSingleLineText(value))
      .pipe(
        z
          .string()
          .min(2, 'Store name must be at least 2 characters')
          .max(120, 'Store name must be 120 characters or less'),
      )
      .optional(),
    whatsapp_number: z
      .string()
      .trim()
      .max(30, 'WhatsApp number is too long')
      .transform((value) => normalizeWhatsAppDigits(value))
      .refine(
        (digits) => digits.length >= 10 && digits.length <= 15,
        'Enter a valid WhatsApp number (10–15 digits, e.g. 2348091234567 or 08091234567)',
      )
      .optional(),
    accent_color: z
      .string()
      .trim()
      .refine(
        (value) => normalizeHexAccentColor(value) !== null,
        'Accent color must be a valid hex color (e.g. #111827)',
      )
      .transform((value) => normalizeHexAccentColor(value)!)
      .optional(),
    logo_url: optionalLogoUrlSchema,
    delivery_zones: deliveryZonesSchema.optional(),
    bank_details: z
      .string()
      .transform((value) => sanitizeMultiLineText(value))
      .pipe(z.string().max(600, 'Bank transfer details must be 600 characters or less'))
      .optional(),
    order_notes_placeholder: z
      .string()
      .transform((value) => {
        const cleaned = sanitizeSingleLineText(value);
        return cleaned.length > 0 ? cleaned : DEFAULT_ORDER_NOTES_PLACEHOLDER;
      })
      .pipe(z.string().max(160, 'Order notes placeholder must be 160 characters or less'))
      .optional(),
  })
  .refine(
    (payload) => Object.values(payload).some((value) => value !== undefined),
    'Provide at least one setting to update',
  );

export type UpdateVendorSettingsBody = z.infer<typeof updateVendorSettingsBodySchema>;
