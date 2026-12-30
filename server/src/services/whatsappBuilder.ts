import { isPickupZone, normalizeWhatsAppDigits } from '../../../shared/delivery.js';
import { formatNaira } from '../../../shared/formatNaira.js';
import type { OrderItemSnapshot } from '../../../shared/types.js';
import { HttpError } from '../middleware/errorHandler.js';

export interface OrderSummaryInput {
  vendorName: string;
  orderCode: string;
  items: OrderItemSnapshot[];
  subtotal: number;
  deliveryZone: string;
  deliveryFee: number;
  total: number;
  customerName: string;
  customerPhone: string;
  deliveryAddress: string;
  orderNotes: string | null;
}

/**
 * Formats an itemized, high-legibility plain-text order invoice for WhatsApp.
 */
export function buildOrderSummaryText(input: OrderSummaryInput): string {
  const itemLines = input.items.map((item) => {
    const lineTotal = formatNaira(item.unitPrice * item.qty);
    if (item.qty > 1) {
      return `• ${item.qty} × ${item.name} — ${lineTotal} (${formatNaira(item.unitPrice)} each)`;
    }
    return `• 1 × ${item.name} — ${lineTotal}`;
  });

  const deliveryLine =
    input.deliveryFee === 0
      ? `Delivery (${input.deliveryZone}): Free`
      : `Delivery (${input.deliveryZone}): ${formatNaira(input.deliveryFee)}`;

  const pickup = isPickupZone(input.deliveryZone);

  const lines: string[] = [
    `*New Order — ${input.vendorName}*`,
    `Order Code: *${input.orderCode}*`,
    '',
    '*Items:*',
    ...itemLines,
    '',
    `Subtotal: ${formatNaira(input.subtotal)}`,
    deliveryLine,
    `*Total: ${formatNaira(input.total)}*`,
    '',
    '*Customer Details:*',
    `Name: ${input.customerName}`,
    `Phone: ${input.customerPhone}`,
    pickup ? `Fulfillment: ${input.deliveryZone}` : `Address: ${input.deliveryAddress}`,
  ];

  if (input.orderNotes && input.orderNotes.trim().length > 0) {
    lines.push(`Notes: ${input.orderNotes.trim()}`);
  }

  return lines.join('\n');
}

/**
 * Builds a properly URL-encoded `wa.me` handoff link for the vendor's WhatsApp number.
 */
export function buildWhatsAppUrl(vendorWhatsAppNumber: string, formattedSummary: string): string {
  const digits = normalizeWhatsAppDigits(vendorWhatsAppNumber);
  if (digits.length < 7) {
    throw new HttpError(500, 'Store WhatsApp number is not configured properly');
  }

  return `https://wa.me/${digits}?text=${encodeURIComponent(formattedSummary)}`;
}
