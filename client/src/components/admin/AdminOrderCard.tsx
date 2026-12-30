import { isPickupZone } from '@shared/delivery';
import { formatNaira } from '@shared/formatNaira';
import type { Order, OrderStatus, VendorPublic } from '@shared/types';
import { useState } from 'react';
import { buildBuyerWhatsAppUrl, formatOrderTimestamp } from '../../lib/buyerWhatsApp';
import { getContrastTextColor, getSafeAccentColor } from '../../lib/theme';

interface AdminOrderCardProps {
  order: Order;
  vendor: VendorPublic;
  isUpdating: boolean;
  onUpdateStatus: (order: Order, nextStatus: OrderStatus) => Promise<void>;
}

const STATUS_BADGE_STYLES: Record<OrderStatus, { label: string; className: string }> = {
  pending: {
    label: 'Pending',
    className: 'bg-amber-50 text-amber-900 border-amber-200',
  },
  paid: {
    label: 'Paid',
    className: 'bg-sky-50 text-sky-900 border-sky-200',
  },
  delivered: {
    label: 'Delivered',
    className: 'bg-emerald-50 text-emerald-900 border-emerald-200',
  },
  cancelled: {
    label: 'Cancelled',
    className: 'bg-stone-100 text-stone-600 border-stone-200',
  },
};

function getCompactItemsPreview(order: Order): string {
  if (order.items.length === 0) {
    return 'No items recorded';
  }
  const first = order.items[0];
  const base = `${first.qty} × ${first.name}`;
  const remaining = order.items.length - 1;
  return remaining > 0 ? `${base} + ${remaining} more` : base;
}

export function AdminOrderCard({
  order,
  vendor,
  isUpdating,
  onUpdateStatus,
}: AdminOrderCardProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);

  const badge = STATUS_BADGE_STYLES[order.status];
  const whatsappUrl = buildBuyerWhatsAppUrl(order, vendor);
  const timestamp = formatOrderTimestamp(order.created_at);
  const pickup = isPickupZone(order.delivery_zone);

  const safeAccent = getSafeAccentColor(vendor.accent_color);
  const accentText = getContrastTextColor(safeAccent);

  const handleStatusChange = async (nextStatus: OrderStatus) => {
    setConfirmCancel(false);
    await onUpdateStatus(order, nextStatus);
  };

  return (
    <article
      id={`admin-order-card-${order.id}`}
      className={`rounded-2xl border transition-colors ${
        order.status === 'cancelled'
          ? 'border-stone-200/70 bg-stone-50/80'
          : 'border-stone-200/90 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)]'
      }`}
    >
      {/* Expandable Summary Header */}
      <button
        id={`admin-order-toggle-${order.id}`}
        type="button"
        aria-expanded={isExpanded}
        onClick={() => setIsExpanded((current) => !current)}
        className="block w-full p-3.5 text-left focus:outline-none"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <span className="font-display text-sm font-extrabold tracking-tight text-stone-950">
              {order.order_code}
            </span>
            <span
              className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${badge.className}`}
            >
              {badge.label}
            </span>
          </div>

          <span className="shrink-0 text-[11px] font-medium text-stone-500">{timestamp}</span>
        </div>

        <div className="mt-2 flex items-baseline justify-between gap-3">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold text-stone-900">{order.customer_name}</p>
            <p className="font-price truncate text-xs text-stone-500">
              {order.customer_phone} · {order.delivery_zone}
            </p>
          </div>

          <p
            className={`font-price shrink-0 text-base font-extrabold tracking-tight ${
              order.status === 'cancelled' ? 'text-stone-400 line-through' : 'text-stone-950'
            }`}
          >
            {formatNaira(order.total)}
          </p>
        </div>

        <div className="mt-2 flex items-center justify-between gap-2 text-xs text-stone-600">
          <p className="min-w-0 flex-1 truncate">{getCompactItemsPreview(order)}</p>
          <span className="inline-flex shrink-0 items-center gap-1 font-semibold text-stone-500">
            <span>{isExpanded ? 'Hide' : 'Details'}</span>
            <svg
              className={`h-3.5 w-3.5 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <path d="m5.5 8 4.5 4.5L14.5 8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
        </div>
      </button>

      {/* Expanded Details */}
      {isExpanded ? (
        <div className="space-y-3 border-t border-stone-100 px-3.5 py-3 text-xs">
          <div>
            <p className="text-[11px] font-bold tracking-wider text-stone-400 uppercase">Items</p>
            <ul className="mt-1.5 space-y-1.5">
              {order.items.map((item, index) => (
                <li
                  key={`${item.productId || item.name}-${index}`}
                  className="flex items-start justify-between gap-3 text-stone-800"
                >
                  <span className="min-w-0 flex-1">
                    <span className="font-price font-semibold">{item.qty} ×</span> {item.name}
                    {item.qty > 1 ? (
                      <span className="font-price text-stone-500">
                        {' '}
                        ({formatNaira(item.unitPrice)} ea)
                      </span>
                    ) : null}
                  </span>
                  <span className="font-price shrink-0 font-semibold text-stone-900">
                    {formatNaira(item.unitPrice * item.qty)}
                  </span>
                </li>
              ))}
            </ul>

            <div className="mt-2.5 space-y-1 border-t border-stone-100 pt-2 text-stone-600">
              <div className="flex items-center justify-between">
                <span>Subtotal</span>
                <span className="font-price font-semibold text-stone-900">
                  {formatNaira(order.subtotal)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="truncate pr-2">Delivery ({order.delivery_zone})</span>
                <span className="font-price shrink-0 font-semibold text-stone-900">
                  {order.delivery_fee === 0 ? 'Free' : formatNaira(order.delivery_fee)}
                </span>
              </div>
              <div className="flex items-center justify-between pt-1 text-sm font-extrabold text-stone-950">
                <span>Total</span>
                <span className="font-price">{formatNaira(order.total)}</span>
              </div>
            </div>
          </div>

          <div className="rounded-xl bg-stone-50 p-3 text-stone-700">
            <p className="text-[11px] font-bold tracking-wider text-stone-400 uppercase">
              {pickup ? 'Pickup Fulfillment' : 'Delivery Address'}
            </p>
            <p className="mt-1 leading-relaxed text-stone-900">
              {pickup
                ? order.delivery_zone
                : order.delivery_address || 'No street address provided'}
            </p>

            {order.order_notes ? (
              <div className="mt-2 border-t border-stone-200/70 pt-2">
                <p className="text-[11px] font-bold tracking-wider text-stone-400 uppercase">
                  Customer Note
                </p>
                <p className="mt-0.5 leading-relaxed whitespace-pre-line text-stone-800">
                  {order.order_notes}
                </p>
              </div>
            ) : null}
          </div>

          {/* Mistake-Recovery Status Switcher */}
          {order.status !== 'pending' ? (
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              <span className="mr-1 text-[11px] font-medium text-stone-400">Change status:</span>
              {order.status !== 'paid' && order.status !== 'cancelled' ? (
                <button
                  type="button"
                  disabled={isUpdating}
                  onClick={() => void handleStatusChange('paid')}
                  className="inline-flex min-h-11 items-center rounded-xl border border-stone-200 bg-white px-3 text-xs font-semibold text-stone-700 hover:bg-stone-100 disabled:opacity-50"
                >
                  Back to Paid
                </button>
              ) : null}
              <button
                type="button"
                disabled={isUpdating}
                onClick={() => void handleStatusChange('pending')}
                className="inline-flex min-h-11 items-center rounded-xl border border-stone-200 bg-white px-3 text-xs font-semibold text-stone-700 hover:bg-stone-100 disabled:opacity-50"
              >
                {order.status === 'cancelled' ? 'Restore as Pending' : 'Back to Pending'}
              </button>
              {order.status === 'delivered' ? (
                <button
                  type="button"
                  disabled={isUpdating}
                  onClick={() => setConfirmCancel(true)}
                  className="inline-flex min-h-11 items-center rounded-xl border border-stone-200 bg-white px-3 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                >
                  Cancel Order
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Bottom 1-Tap Action Strip */}
      <div className="border-t border-stone-100 px-3.5 py-2.5">
        {confirmCancel ? (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold text-rose-800">Cancel {order.order_code}?</p>
            <div className="flex items-center gap-2">
              <button
                id={`admin-order-keep-${order.id}`}
                type="button"
                disabled={isUpdating}
                onClick={() => setConfirmCancel(false)}
                className="inline-flex min-h-11 items-center rounded-xl border border-stone-200 bg-white px-3.5 text-xs font-semibold text-stone-700 hover:bg-stone-100"
              >
                Keep
              </button>
              <button
                id={`admin-order-confirm-cancel-${order.id}`}
                type="button"
                disabled={isUpdating}
                onClick={() => void handleStatusChange('cancelled')}
                className="inline-flex min-h-11 items-center rounded-xl bg-rose-600 px-3.5 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-60"
              >
                {isUpdating ? 'Cancelling...' : 'Confirm Cancel'}
              </button>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 flex-1 items-center gap-1.5">
              {order.status === 'pending' ? (
                <>
                  <button
                    id={`admin-order-mark-paid-${order.id}`}
                    type="button"
                    disabled={isUpdating}
                    onClick={() => void handleStatusChange('paid')}
                    style={{ backgroundColor: safeAccent, color: accentText }}
                    className="inline-flex min-h-11 items-center justify-center rounded-xl px-3.5 text-xs font-bold shadow-xs transition-opacity hover:opacity-95 disabled:opacity-60"
                  >
                    {isUpdating ? 'Saving...' : 'Mark Paid'}
                  </button>
                  <button
                    id={`admin-order-cancel-${order.id}`}
                    type="button"
                    disabled={isUpdating}
                    onClick={() => setConfirmCancel(true)}
                    className="inline-flex min-h-11 items-center justify-center rounded-xl border border-stone-200 bg-white px-3 text-xs font-semibold text-stone-600 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-50"
                  >
                    Cancel
                  </button>
                </>
              ) : order.status === 'paid' ? (
                <>
                  <button
                    id={`admin-order-mark-delivered-${order.id}`}
                    type="button"
                    disabled={isUpdating}
                    onClick={() => void handleStatusChange('delivered')}
                    style={{ backgroundColor: safeAccent, color: accentText }}
                    className="inline-flex min-h-11 items-center justify-center rounded-xl px-3.5 text-xs font-bold shadow-xs transition-opacity hover:opacity-95 disabled:opacity-60"
                  >
                    {isUpdating ? 'Saving...' : 'Mark Delivered'}
                  </button>
                  <button
                    id={`admin-order-cancel-${order.id}`}
                    type="button"
                    disabled={isUpdating}
                    onClick={() => setConfirmCancel(true)}
                    className="inline-flex min-h-11 items-center justify-center rounded-xl border border-stone-200 bg-white px-3 text-xs font-semibold text-stone-600 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-50"
                  >
                    Cancel
                  </button>
                </>
              ) : order.status === 'delivered' ? (
                <span className="inline-flex min-h-11 items-center gap-1.5 text-xs font-semibold text-emerald-800">
                  <svg
                    className="h-4 w-4 text-emerald-600"
                    viewBox="0 0 20 20"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.3"
                    aria-hidden="true"
                  >
                    <path d="M4.5 10.5 8 14l7.5-8" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  Completed
                </span>
              ) : (
                <button
                  id={`admin-order-reopen-${order.id}`}
                  type="button"
                  disabled={isUpdating}
                  onClick={() => void handleStatusChange('pending')}
                  className="inline-flex min-h-11 items-center justify-center rounded-xl border border-stone-200 bg-white px-3.5 text-xs font-semibold text-stone-800 hover:bg-stone-100 disabled:opacity-60"
                >
                  {isUpdating ? 'Restoring...' : 'Reopen'}
                </button>
              )}
            </div>

            {whatsappUrl ? (
              <a
                id={`admin-order-whatsapp-${order.id}`}
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`WhatsApp ${order.customer_name} about order ${order.order_code}`}
                className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-3 text-xs font-bold text-white shadow-xs transition-colors hover:bg-emerald-800 active:scale-[0.98]"
              >
                <svg
                  className="h-4 w-4 shrink-0"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  aria-hidden="true"
                >
                  <path
                    d="M20 11.5A8.5 8.5 0 0 1 7.6 19.05L4 20l1.05-3.45A8.5 8.5 0 1 1 20 11.5Z"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M9.5 9.25c.2-.45.45-.45.7-.45h.45c.2 0 .45.05.6.45l.65 1.55c.1.25.05.5-.1.7l-.45.55a6.5 6.5 0 0 0 2.6 2.6l.55-.45c.2-.15.45-.2.7-.1l1.55.65c.4.15.45.4.45.6v.45c0 .25 0 .5-.45.7-.5.2-1.5.55-3.05-.05a10.4 10.4 0 0 1-4.65-4.65c-.6-1.55-.25-2.55-.05-3.05Z"
                    strokeLinejoin="round"
                  />
                </svg>
                <span className="sm:hidden">WhatsApp</span>
                <span className="hidden sm:inline">WhatsApp Buyer</span>
              </a>
            ) : null}
          </div>
        )}
      </div>
    </article>
  );
}
