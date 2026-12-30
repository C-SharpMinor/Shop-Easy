import { isPickupZone, normalizeWhatsAppDigits } from '@shared/delivery';
import { formatNaira } from '@shared/formatNaira';
import type { Order, VendorPublic } from '@shared/types';

const lagosYmdFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Africa/Lagos',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const lagosTimeFormatter = new Intl.DateTimeFormat('en-NG', {
  timeZone: 'Africa/Lagos',
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
});

const lagosShortDateFormatter = new Intl.DateTimeFormat('en-NG', {
  timeZone: 'Africa/Lagos',
  day: 'numeric',
  month: 'short',
});

const lagosFullDateFormatter = new Intl.DateTimeFormat('en-NG', {
  timeZone: 'Africa/Lagos',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

function getLagosYmd(date: Date): { year: string; ymd: string } {
  const parts = lagosYmdFormatter.formatToParts(date);
  const year = parts.find((part) => part.type === 'year')?.value ?? '1970';
  const month = parts.find((part) => part.type === 'month')?.value ?? '01';
  const day = parts.find((part) => part.type === 'day')?.value ?? '01';
  return { year, ymd: `${year}-${month}-${day}` };
}

/**
 * Formats an ISO timestamp in Africa/Lagos (WAT) time as e.g.
 * "Today · 2:14 PM", "Yesterday · 5:02 PM", or "28 Dec · 11:30 AM".
 */
export function formatOrderTimestamp(isoDate: string, now: Date = new Date()): string {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) {
    return '';
  }

  const timeLabel = lagosTimeFormatter.format(parsed);
  const orderDate = getLagosYmd(parsed);
  const todayDate = getLagosYmd(now);

  if (orderDate.ymd === todayDate.ymd) {
    return `Today · ${timeLabel}`;
  }

  const todayMidnightMs = Date.parse(`${todayDate.ymd}T00:00:00+01:00`);
  const yesterdayDate = getLagosYmd(new Date(todayMidnightMs - 86_400_000));
  if (orderDate.ymd === yesterdayDate.ymd) {
    return `Yesterday · ${timeLabel}`;
  }

  const dateLabel =
    orderDate.year === todayDate.year
      ? lagosShortDateFormatter.format(parsed)
      : lagosFullDateFormatter.format(parsed);

  return `${dateLabel} · ${timeLabel}`;
}

export function buildBuyerFollowUpMessage(
  order: Pick<Order, 'order_code' | 'customer_name' | 'total' | 'status' | 'delivery_zone'>,
  vendor: Pick<VendorPublic, 'name' | 'bank_details'>,
): string {
  const buyerName = order.customer_name.trim() || 'there';

  switch (order.status) {
    case 'pending': {
      const lines = [
        `Hi ${buyerName}, thanks for your order *${order.order_code}* (${formatNaira(order.total)}) with ${vendor.name}!`,
      ];
      if (vendor.bank_details.trim()) {
        lines.push('', 'Please transfer to:', vendor.bank_details.trim());
      }
      lines.push(
        '',
        'Kindly share your payment receipt here once sent so we can process your order.',
      );
      return lines.join('\n');
    }

    case 'paid': {
      const fulfillmentLine = isPickupZone(order.delivery_zone)
        ? `Your order is being prepared for ${order.delivery_zone}. We will message you once it is ready.`
        : `Your order is being prepared for delivery (${order.delivery_zone}). We will share dispatch updates shortly.`;
      return [
        `Hi ${buyerName}, we have confirmed your payment of ${formatNaira(order.total)} for order *${order.order_code}* with ${vendor.name}!`,
        '',
        fulfillmentLine,
      ].join('\n');
    }

    case 'delivered':
      return `Hi ${buyerName}, thank you for shopping with ${vendor.name}! We hope you love your order *${order.order_code}*. Feel free to message us anytime.`;

    case 'cancelled':
      return `Hi ${buyerName}, following up on your cancelled order *${order.order_code}* with ${vendor.name}. Let us know if you would like to place a fresh order anytime.`;
  }
}

/**
 * Builds an encoded `wa.me` follow-up link for a buyer's phone number.
 * Automatically normalizes 11-digit Nigerian numbers (080... -> 234...).
 */
export function buildBuyerWhatsAppUrl(
  order: Pick<
    Order,
    'order_code' | 'customer_name' | 'customer_phone' | 'total' | 'status' | 'delivery_zone'
  >,
  vendor: Pick<VendorPublic, 'name' | 'bank_details'>,
): string | null {
  const digits = normalizeWhatsAppDigits(order.customer_phone);
  if (digits.length < 7) {
    return null;
  }

  const message = buildBuyerFollowUpMessage(order, vendor);
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}
