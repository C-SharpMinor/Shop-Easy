import { isPickupZone } from '@shared/delivery';
import { formatNaira } from '@shared/formatNaira';
import type { Order, VendorPublic } from '@shared/types';

/**
 * Formats a clean, plain-text dispatch summary that Lagos vendors can copy in
 * one tap and paste directly to a dispatch rider (Gokada, Kwik, Chowdeck Relay,
 * or an independent bike rider) on WhatsApp.
 */
export function buildRiderDetailsText(
  order: Pick<
    Order,
    | 'order_code'
    | 'customer_name'
    | 'customer_phone'
    | 'delivery_zone'
    | 'delivery_address'
    | 'order_notes'
    | 'items'
    | 'total'
    | 'status'
  >,
  vendor: Pick<VendorPublic, 'name'>,
): string {
  const pickup = isPickupZone(order.delivery_zone);
  const totalUnits = order.items.reduce((sum, item) => sum + item.qty, 0);
  const itemsSummary =
    order.items.length > 0
      ? order.items.map((item) => `${item.qty}x ${item.name}`).join(', ')
      : 'No items listed';

  const paymentStatus =
    order.status === 'paid' || order.status === 'delivered'
      ? `PAID (${formatNaira(order.total)})`
      : `PENDING PAYMENT (${formatNaira(order.total)})`;

  const lines = [
    `DISPATCH DETAILS — ${order.order_code}`,
    `Vendor: ${vendor.name.trim()}`,
    `Customer: ${order.customer_name.trim()}`,
    `Phone: ${order.customer_phone.trim()}`,
    `Zone: ${order.delivery_zone.trim()}`,
    pickup
      ? `Fulfillment: Customer Pickup (${order.delivery_zone.trim()})`
      : `Address: ${order.delivery_address.trim() || 'Confirm street address with buyer'}`,
    `Items (${totalUnits}): ${itemsSummary}`,
  ];

  if (order.order_notes?.trim()) {
    lines.push(`Note: ${order.order_notes.trim()}`);
  }

  lines.push(`Payment: ${paymentStatus}`);

  return lines.join('\n');
}
