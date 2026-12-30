import { z } from 'zod';
import { sanitizePhoneDigits } from '../../../shared/delivery.js';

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
    .trim()
    .min(2, 'Please enter your full name')
    .max(120, 'Name is too long'),
  customerPhone: z
    .string()
    .trim()
    .refine((value) => {
      const digits = sanitizePhoneDigits(value);
      return digits.length >= 10 && digits.length <= 15;
    }, 'Enter a valid phone or WhatsApp number (10–15 digits)'),
  deliveryZone: z
    .string()
    .trim()
    .min(1, 'Please select a delivery or pickup zone')
    .max(120, 'Delivery zone label is too long'),
  deliveryAddress: z
    .string()
    .trim()
    .max(300, 'Delivery address is too long')
    .optional()
    .transform((value) => value ?? ''),
  orderNotes: z
    .string()
    .trim()
    .max(500, 'Order notes are too long')
    .optional()
    .transform((value) => (value && value.length > 0 ? value : null)),
  items: z
    .array(orderItemInputSchema)
    .min(1, 'Order must contain at least one item')
    .max(50, 'Too many items in a single order'),
});

export type CreateOrderBody = z.infer<typeof createOrderBodySchema>;

export const ORDER_STATUSES = ['pending', 'paid', 'delivered', 'cancelled'] as const;

export const orderStatusFilterQuerySchema = z.object({
  status: z.enum(['all', ...ORDER_STATUSES]).optional().default('all'),
});

export const orderIdParamSchema = slugParamSchema.extend({
  orderId: z.uuid('Invalid order ID'),
});

export const updateOrderStatusBodySchema = z.object({
  status: z.enum(ORDER_STATUSES, 'Invalid order status'),
});

export type UpdateOrderStatusBody = z.infer<typeof updateOrderStatusBodySchema>;
