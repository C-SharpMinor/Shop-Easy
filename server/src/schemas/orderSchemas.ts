import { z } from 'zod';
import { sanitizePhoneDigits } from '../../../shared/delivery.js';
import { sanitizeMultiLineText, sanitizeSingleLineText } from '../lib/inputSanitize.js';

const ALLOWED_PHONE_CHARS_REGEX = /^[\d\s+\-().]+$/;

export const slugParamSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(1, 'Store slug is required')
    .max(80, 'Store slug is too long')
    .regex(/^[a-z0-9-]+$/i, 'Store slug may only contain letters, numbers, and hyphens'),
});

const orderItemInputSchema = z.object({
  productId: z.uuid('Invalid product ID'),
  qty: z
    .number()
    .int('Quantity must be a whole number')
    .min(1, 'Quantity must be at least 1')
    .max(99, 'Quantity cannot exceed 99'),
});

export const createOrderBodySchema = z.object({
  customerName: z
    .string()
    .transform((value) => sanitizeSingleLineText(value))
    .pipe(
      z
        .string()
        .min(2, 'Please enter your full name')
        .max(120, 'Name must be 120 characters or less'),
    ),
  customerPhone: z
    .string()
    .transform((value) => sanitizeSingleLineText(value))
    .pipe(
      z
        .string()
        .min(10, 'Enter a valid phone or WhatsApp number (10–15 digits)')
        .max(30, 'Phone number is too long')
        .regex(
          ALLOWED_PHONE_CHARS_REGEX,
          'Phone number may only contain digits, spaces, +, -, or parentheses',
        )
        .refine((value) => {
          const digits = sanitizePhoneDigits(value);
          return digits.length >= 10 && digits.length <= 15;
        }, 'Enter a valid phone or WhatsApp number (10–15 digits)'),
    ),
  deliveryZone: z
    .string()
    .transform((value) => sanitizeSingleLineText(value))
    .pipe(
      z
        .string()
        .min(1, 'Please select a delivery or pickup zone')
        .max(120, 'Delivery zone label is too long'),
    ),
  deliveryAddress: z
    .string()
    .optional()
    .transform((value) => (value ? sanitizeSingleLineText(value) : ''))
    .pipe(z.string().max(300, 'Delivery address must be 300 characters or less')),
  orderNotes: z
    .string()
    .optional()
    .transform((value) => {
      if (!value) return null;
      const cleaned = sanitizeMultiLineText(value);
      return cleaned.length > 0 ? cleaned : null;
    })
    .pipe(z.string().max(500, 'Order notes must be 500 characters or less').nullable()),
  items: z
    .array(orderItemInputSchema)
    .min(1, 'Order must contain at least one item')
    .max(50, 'You can include up to 50 different items in a single order'),
});

export type CreateOrderBody = z.infer<typeof createOrderBodySchema>;

export const ORDER_STATUSES = ['pending', 'paid', 'delivered', 'cancelled'] as const;

export const orderStatusFilterQuerySchema = z.object({
  status: z.enum(['all', ...ORDER_STATUSES]).optional().default('all'),
  offset: z.coerce.number().int().min(0).max(10_000).optional().default(0),
});

export const orderIdParamSchema = slugParamSchema.extend({
  orderId: z.uuid('Invalid order ID'),
});

export const updateOrderStatusBodySchema = z.object({
  status: z.enum(ORDER_STATUSES, 'Invalid order status'),
});

export type UpdateOrderStatusBody = z.infer<typeof updateOrderStatusBodySchema>;
