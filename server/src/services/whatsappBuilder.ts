import { isPickupZone, normalizeWhatsAppDigits } from '../../../shared/delivery.js';
import { formatNaira } from '../../../shared/formatNaira.js';
import type { OrderItemSnapshot } from '../../../shared/types.js';
import { sanitizeMultiLineText, sanitizeSingleLineText } from '../lib/inputSanitize.js';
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
 * Collapses newlines/control characters in single-line fields to prevent
 * invoice line-spoofing inside the vendor's WhatsApp chat.
 */
export function buildOrderSummaryText(input: OrderSummaryInput): string {
  const safeVendorName = sanitizeSingleLineText(input.vendorName) || 'Store';
  const safeOrderCode = sanitizeSingleLineText(input.orderCode);
  const safeDeliveryZone = sanitizeSingleLineText(input.deliveryZone) || 'Standard Delivery';
  const safeCustomerName = sanitizeSingleLineText(input.customerName);
  const safeCustomerPhone = sanitizeSingleLineText(input.customerPhone);
  const safeDeliveryAddress = sanitizeSingleLineText(input.deliveryAddress);

  const itemLines = input.items.map((item) => {
    const safeItemName = sanitizeSingleLineText(item.name) || 'Item';
    const lineTotal = formatNaira(item.unitPrice * item.qty);
    if (item.qty > 1) {
      return `• ${item.qty} × ${safeItemName} — ${lineTotal} (${formatNaira(item.unitPrice)} each)`;
    }
    return `• 1 × ${safeItemName} — ${lineTotal}`;
  });

  const deliveryLine =
    input.deliveryFee === 0
      ? `Delivery (${safeDeliveryZone}): Free`
      : `Delivery (${safeDeliveryZone}): ${formatNaira(input.deliveryFee)}`;

  const pickup = isPickupZone(safeDeliveryZone);

  const lines: string[] = [
    `*New Order — ${safeVendorName}*`,
    `Order Code: *${safeOrderCode}*`,
    '',
    '*Items:*',
    ...itemLines,
    '',
    `Subtotal: ${formatNaira(input.subtotal)}`,
    deliveryLine,
    `*Total: ${formatNaira(input.total)}*`,
    '',
    '*Customer Details:*',
    `Name: ${safeCustomerName}`,
    `Phone: ${safeCustomerPhone}`,
    pickup ? `Fulfillment: ${safeDeliveryZone}` : `Address: ${safeDeliveryAddress}`,
  ];

  if (input.orderNotes) {
    const safeNotes = sanitizeMultiLineText(input.orderNotes);
    if (safeNotes.length > 0) {
      lines.push(`Notes: ${safeNotes}`);
    }
  }

  return lines.join('\n');
}

/**
 * Validates that a vendor's configured WhatsApp number has enough digits for `wa.me`.
 */
export function hasValidWhatsAppNumber(rawNumber: string): boolean {
  return normalizeWhatsAppDigits(rawNumber).length >= 7;
}

/**
 * Builds a properly URL-encoded `wa.me` handoff link for the vendor's WhatsApp number.
 */
export function buildWhatsAppUrl(vendorWhatsAppNumber: string, formattedSummary: string): string {
  const digits = normalizeWhatsAppDigits(vendorWhatsAppNumber);
  if (digits.length < 7) {
    throw new HttpError(
      503,
      'This store’s WhatsApp number is not configured properly right now. Please contact the seller directly.',
      undefined,
      'VENDOR_WHATSAPP_INVALID',
    );
  }

  return `https://wa.me/${digits}?text=${encodeURIComponent(formattedSummary)}`;
}
