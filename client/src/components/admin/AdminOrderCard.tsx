import { buildPhoneCallHref, isPickupZone } from '@shared/delivery';
import { formatNaira } from '@shared/formatNaira';
import type { Order, OrderStatus, OrderStatusFilter, VendorPublic } from '@shared/types';
import { useEffect, useRef, useState } from 'react';
import { buildBuyerWhatsAppUrl, formatOrderTimestamp } from '../../lib/buyerWhatsApp';
import { copyTextToClipboard } from '../../lib/clipboard';
import { buildRiderDetailsText } from '../../lib/riderDetails';
import { getContrastTextColor, getSafeAccentColor } from '../../lib/theme';

interface AdminOrderCardProps {
  order: Order;
  vendor: VendorPublic;
  isUpdating: boolean;
  isJustPaidHandoff?: boolean;
  activeFilter?: OrderStatusFilter;
  onUpdateStatus: (order: Order, nextStatus: OrderStatus) => Promise<void>;
  onDismissHandoff?: (orderId: string) => void;
  onNotify?: (text: string, tone?: 'success' | 'error') => void;
}

const STATUS_BADGE_STYLES: Record<
  OrderStatus,
  { label: string; className: string; dotClassName: string }
> = {
  pending: {
    label: 'Pending',
    className: 'border-amber-300/80 bg-amber-50 text-amber-950',
    dotClassName: 'bg-amber-500',
  },
  paid: {
    label: 'Paid',
    className: 'border-sky-300/80 bg-sky-50 text-sky-950',
    dotClassName: 'bg-sky-600',
  },
  delivered: {
    label: 'Delivered',
    className: 'border-emerald-600/25 bg-emerald-50 text-emerald-950',
    dotClassName: 'bg-emerald-600',
  },
  cancelled: {
    label: 'Cancelled',
    className: 'border-stone-200 bg-stone-100 text-stone-600',
    dotClassName: 'bg-stone-400',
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
  isJustPaidHandoff = false,
  activeFilter = 'all',
  onUpdateStatus,
  onDismissHandoff,
  onNotify,
}: AdminOrderCardProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [riderCopied, setRiderCopied] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const badge = STATUS_BADGE_STYLES[order.status];
  const whatsappUrl = buildBuyerWhatsAppUrl(order, vendor);
  const callHref = buildPhoneCallHref(order.customer_phone);
  const timestamp = formatOrderTimestamp(order.created_at);
  const pickup = isPickupZone(order.delivery_zone);
  const detailsPanelId = `admin-order-details-${order.id}`;

  const safeAccent = getSafeAccentColor(vendor.accent_color);
  const accentText = getContrastTextColor(safeAccent);
  const showPaidHandoff = isJustPaidHandoff && order.status === 'paid' && !confirmCancel;

  const handleStatusChange = async (nextStatus: OrderStatus) => {
    setConfirmCancel(false);
    await onUpdateStatus(order, nextStatus);
  };

  const handleCopyRiderDetails = async () => {
    const text = buildRiderDetailsText(order, vendor);
    const copied = await copyTextToClipboard(text);
    if (!copied) {
      setIsExpanded(true);
      onNotify?.('Clipboard blocked — copy buyer phone or address from details below.', 'error');
      return;
    }

    setRiderCopied(true);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      setRiderCopied(false);
      copyTimerRef.current = null;
    }, 2200);

    onNotify?.(
      pickup
        ? `Pickup details copied for ${order.order_code}`
        : `Rider details copied for ${order.order_code}`,
    );
  };

  const copyDefaultLabel = pickup ? 'Copy Pickup Info' : 'Copy Rider Details';
  const copyCopiedLabel = pickup ? 'Pickup Copied!' : 'Rider Copied!';

  return (
    <article
      id={`admin-order-card-${order.id}`}
      className={`rounded-2xl border transition-colors ${
        order.status === 'cancelled'
          ? 'border-stone-200/75 bg-stone-100/55'
          : showPaidHandoff
            ? 'border-emerald-600/35 bg-white shadow-(--shadow-elevated)'
            : 'border-stone-200/95 bg-white shadow-(--shadow-card)'
      }`}
    >
      {/* Expandable Summary Header */}
      <button
        id={`admin-order-toggle-${order.id}`}
        type="button"
        aria-expanded={isExpanded}
        aria-controls={detailsPanelId}
        onClick={() => setIsExpanded((current) => !current)}
        className="focus-ring block w-full rounded-t-2xl p-3.5 text-left"
      >
        <div className="flex items-center justify-between gap-1.5">
          <div className="flex min-w-0 items-center gap-1.5">
            <span className="font-display shrink-0 text-sm font-extrabold tracking-[-0.015em] whitespace-nowrap text-stone-950">
              {order.order_code}
            </span>
            <span
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ${badge.className}`}
            >
              <span
                className={`h-1.5 w-1.5 shrink-0 rounded-full ${badge.dotClassName}`}
                aria-hidden="true"
              />
              {badge.label}
            </span>
          </div>

          <span className="shrink-0 text-[11px] font-medium whitespace-nowrap text-stone-500">
            {timestamp}
          </span>
        </div>

        <div className="mt-2 flex items-baseline justify-between gap-3">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold text-stone-900">{order.customer_name}</p>
            <p className="font-price mt-0.5 truncate text-xs text-stone-600">
              {order.customer_phone} · {order.delivery_zone}
            </p>
          </div>

          <p
            className={`font-price shrink-0 text-base font-extrabold tracking-[-0.02em] ${
              order.status === 'cancelled' ? 'text-stone-500 line-through' : 'text-stone-950'
            }`}
          >
            {formatNaira(order.total)}
          </p>
        </div>

        <div className="mt-2 flex items-center justify-between gap-2 text-xs text-stone-600">
          <p className="min-w-0 flex-1 truncate">{getCompactItemsPreview(order)}</p>
          <span className="inline-flex shrink-0 items-center gap-1 font-semibold text-stone-600">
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
        <div id={detailsPanelId} className="space-y-3 border-t border-stone-100 px-3.5 py-3 text-xs">
          <div>
            <p className="text-[11px] font-bold tracking-[0.04em] text-stone-500 uppercase">
              Items
            </p>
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
                <span className="truncate pr-2">
                  {pickup ? order.delivery_zone : `Delivery (${order.delivery_zone})`}
                </span>
                <span
                  className={`font-price shrink-0 font-semibold ${
                    order.delivery_fee === 0 ? 'text-emerald-700' : 'text-stone-900'
                  }`}
                >
                  {order.delivery_fee === 0 ? 'Free' : formatNaira(order.delivery_fee)}
                </span>
              </div>
              <div className="flex items-center justify-between pt-1 text-sm font-extrabold text-stone-950">
                <span>Total</span>
                <span className="font-price">{formatNaira(order.total)}</span>
              </div>
            </div>
          </div>

          {/* Selectable & Callable Buyer Contact Row */}
          <div className="flex items-center justify-between gap-2 rounded-xl border border-stone-200/80 bg-white px-3 py-2.5">
            <div className="min-w-0 flex-1 select-text">
              <p className="text-[11px] font-bold tracking-[0.04em] text-stone-500 uppercase">
                Buyer Contact
              </p>
              <p className="mt-0.5 truncate font-semibold text-stone-900">{order.customer_name}</p>
              <p className="font-price mt-0.5 text-xs font-medium text-stone-700 select-all">
                {order.customer_phone}
              </p>
            </div>

            {callHref ? (
              <a
                id={`admin-order-call-${order.id}`}
                href={callHref}
                aria-label={`Call ${order.customer_name}`}
                className="focus-ring inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-3.5 text-xs font-bold text-stone-800 transition-colors hover:border-stone-300 hover:bg-stone-100 hover:text-stone-950"
              >
                <svg
                  className="h-3.5 w-3.5 shrink-0 text-stone-600"
                  viewBox="0 0 20 20"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  aria-hidden="true"
                >
                  <path
                    d="M3.8 4.6c.3-.7 1-1.1 1.8-1.1h1.2c.6 0 1.2.4 1.4 1l.8 2.1c.2.5.1 1.1-.3 1.5l-.9.9a10.4 10.4 0 0 0 3.7 3.7l.9-.9c.4-.4 1-.5 1.5-.3l2.1.8c.6.2 1 .8 1 1.4v1.2c0 .8-.4 1.5-1.1 1.8-1.1.5-2.9.9-5.4-.3a15.3 15.3 0 0 1-6.4-6.4c-1.2-2.5-.8-4.3-.3-5.4Z"
                    strokeLinejoin="round"
                  />
                </svg>
                <span>Call</span>
              </a>
            ) : null}
          </div>

          <div className="rounded-xl border border-stone-200/80 bg-stone-50/90 p-3 text-stone-700 select-text">
            <p className="text-[11px] font-bold tracking-[0.04em] text-stone-500 uppercase">
              {pickup ? 'Pickup Fulfillment' : 'Delivery Address'}
            </p>
            <p className="mt-1 leading-relaxed font-medium text-stone-900">
              {pickup
                ? order.delivery_zone
                : order.delivery_address || 'No street address provided'}
            </p>

            {order.order_notes ? (
              <div className="mt-2 border-t border-stone-200/80 pt-2">
                <p className="text-[11px] font-bold tracking-[0.04em] text-stone-500 uppercase">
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
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <span className="mr-0.5 text-[11px] font-semibold text-stone-500">
                Change status:
              </span>
              {order.status !== 'paid' && order.status !== 'cancelled' ? (
                <button
                  type="button"
                  disabled={isUpdating}
                  onClick={() => void handleStatusChange('paid')}
                  className="focus-ring inline-flex min-h-11 items-center rounded-xl border border-stone-200 bg-white px-3 text-xs font-semibold text-stone-700 transition-colors hover:bg-stone-100 disabled:opacity-50"
                >
                  Back to Paid
                </button>
              ) : null}
              <button
                type="button"
                disabled={isUpdating}
                onClick={() => void handleStatusChange('pending')}
                className="focus-ring inline-flex min-h-11 items-center rounded-xl border border-stone-200 bg-white px-3 text-xs font-semibold text-stone-700 transition-colors hover:bg-stone-100 disabled:opacity-50"
              >
                {order.status === 'cancelled' ? 'Restore as Pending' : 'Back to Pending'}
              </button>
              {order.status === 'delivered' && !confirmCancel ? (
                <button
                  type="button"
                  disabled={isUpdating}
                  onClick={() => setConfirmCancel(true)}
                  className="focus-ring inline-flex min-h-11 items-center rounded-xl border border-stone-200 bg-white px-3 text-xs font-semibold text-rose-700 transition-colors hover:border-rose-200 hover:bg-rose-50 disabled:opacity-50"
                >
                  Cancel Order
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Bottom 1-Tap Action & Handoff Footer */}
      <div className="space-y-2 border-t border-stone-100 px-3.5 py-3">
        {showPaidHandoff ? (
          <div
            id={`admin-order-paid-handoff-${order.id}`}
            className="animate-fade-in space-y-2 rounded-xl border border-emerald-600/30 bg-emerald-50/80 p-3"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold whitespace-nowrap text-emerald-950">
                <svg
                  className="h-4 w-4 shrink-0 text-emerald-700"
                  viewBox="0 0 20 20"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.3"
                  aria-hidden="true"
                >
                  <path d="M4.5 10.5 8 14l7.5-8" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                <span>Payment confirmed</span>
              </span>
              <span className="rounded-full bg-emerald-200/75 px-2 py-0.5 text-[10px] font-extrabold tracking-wide text-emerald-950 uppercase">
                Paid
              </span>
            </div>

            {whatsappUrl ? (
              <a
                id={`admin-order-handoff-whatsapp-${order.id}`}
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Send payment receipt on WhatsApp to ${order.customer_name}`}
                className="focus-ring inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl bg-[#047857] px-4 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#0b6e4f] active:scale-[0.99]"
              >
                <svg
                  className="h-4 w-4 shrink-0"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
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
                <span>Send Receipt on WhatsApp</span>
              </a>
            ) : null}

            <div className="grid grid-cols-2 gap-2">
              <button
                id={`admin-order-copy-rider-${order.id}`}
                type="button"
                onClick={() => void handleCopyRiderDetails()}
                aria-label={`Copy paid dispatch details for ${order.order_code}`}
                className={`focus-ring inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl border px-2.5 text-xs font-bold whitespace-nowrap transition-colors active:scale-[0.985] ${
                  riderCopied
                    ? 'border-emerald-700/35 bg-emerald-100 text-emerald-950'
                    : 'border-emerald-700/25 bg-white text-emerald-950 hover:bg-emerald-100/60'
                }`}
              >
                <svg
                  className="h-3.5 w-3.5 shrink-0 text-emerald-700"
                  viewBox="0 0 20 20"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={riderCopied ? '2.4' : '1.9'}
                  aria-hidden="true"
                >
                  {riderCopied ? (
                    <path d="M4.5 10.5 8 14l7.5-8" strokeLinecap="round" strokeLinejoin="round" />
                  ) : (
                    <>
                      <rect x="6.5" y="6.5" width="9.5" height="10.5" rx="1.8" />
                      <path d="M4.5 12.5H4.2A1.7 1.7 0 0 1 2.5 10.8V4.2A1.7 1.7 0 0 1 4.2 2.5h6.6a1.7 1.7 0 0 1 1.7 1.7v.3" />
                    </>
                  )}
                </svg>
                <span>
                  {riderCopied
                    ? copyCopiedLabel
                    : pickup
                      ? 'Copy Pickup Info'
                      : 'Copy PAID Rider'}
                </span>
              </button>

              <button
                id={`admin-order-handoff-done-${order.id}`}
                type="button"
                onClick={() => onDismissHandoff?.(order.id)}
                className="focus-ring inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-stone-200 bg-white px-3 text-xs font-semibold whitespace-nowrap text-stone-700 transition-colors hover:bg-stone-100 hover:text-stone-950"
              >
                {activeFilter === 'pending' ? 'Done · Clear' : 'Done'}
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Row 1: 1-Tap Rider Details Copy + Buyer WhatsApp Follow-Up */}
            <div className={`grid gap-2 ${whatsappUrl ? 'grid-cols-2' : 'grid-cols-1'}`}>
              <button
                id={`admin-order-copy-rider-${order.id}`}
                type="button"
                onClick={() => void handleCopyRiderDetails()}
                aria-label={`Copy dispatch details for ${order.order_code}`}
                className={`focus-ring inline-flex min-h-11 w-full items-center justify-center gap-1 overflow-hidden rounded-xl border px-2 text-[11.5px] font-semibold tracking-[-0.01em] whitespace-nowrap transition-colors active:scale-[0.985] sm:gap-1.5 sm:px-3 sm:text-xs ${
                  riderCopied
                    ? 'border-emerald-600/30 bg-emerald-50 text-emerald-900'
                    : 'border-stone-200/95 bg-stone-50/90 text-stone-800 hover:border-stone-300 hover:bg-stone-100 hover:text-stone-950'
                }`}
              >
                {riderCopied ? (
                  <>
                    <svg
                      className="h-3.5 w-3.5 shrink-0 text-emerald-700"
                      viewBox="0 0 20 20"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.4"
                      aria-hidden="true"
                    >
                      <path
                        d="M4.5 10.5 8 14l7.5-8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                    <span>{copyCopiedLabel}</span>
                  </>
                ) : (
                  <>
                    <svg
                      className="h-3.5 w-3.5 shrink-0 text-stone-500"
                      viewBox="0 0 20 20"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      aria-hidden="true"
                    >
                      <rect x="6.5" y="6.5" width="9.5" height="10.5" rx="1.8" />
                      <path d="M4.5 12.5H4.2A1.7 1.7 0 0 1 2.5 10.8V4.2A1.7 1.7 0 0 1 4.2 2.5h6.6a1.7 1.7 0 0 1 1.7 1.7v.3" />
                    </svg>
                    <span>{copyDefaultLabel}</span>
                  </>
                )}
              </button>

              {whatsappUrl ? (
                <a
                  id={`admin-order-whatsapp-${order.id}`}
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`WhatsApp ${order.customer_name} about order ${order.order_code}`}
                  className="focus-ring inline-flex min-h-11 w-full items-center justify-center gap-1 overflow-hidden rounded-xl border border-emerald-700/25 bg-emerald-50/85 px-2 text-[11.5px] font-bold tracking-[-0.01em] whitespace-nowrap text-emerald-900 transition-colors hover:bg-emerald-100/80 active:scale-[0.985] sm:gap-1.5 sm:px-3 sm:text-xs"
                >
                  <svg
                    className="h-3.5 w-3.5 shrink-0 text-emerald-700 sm:h-4 sm:w-4"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.95"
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
                  <span>WhatsApp Buyer</span>
                </a>
              ) : null}
            </div>

            {/* Row 2: 1-Tap Status Progression (Pending -> Paid -> Delivered) + Safe Cancel */}
            {confirmCancel ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50/75 px-3 py-2">
                <p className="text-xs font-semibold text-rose-900">Cancel {order.order_code}?</p>
                <div className="flex items-center gap-2">
                  <button
                    id={`admin-order-keep-${order.id}`}
                    type="button"
                    disabled={isUpdating}
                    onClick={() => setConfirmCancel(false)}
                    className="focus-ring inline-flex min-h-11 items-center rounded-xl border border-stone-200 bg-white px-3.5 text-xs font-semibold text-stone-700 transition-colors hover:bg-stone-100"
                  >
                    Keep
                  </button>
                  <button
                    id={`admin-order-confirm-cancel-${order.id}`}
                    type="button"
                    disabled={isUpdating}
                    onClick={() => void handleStatusChange('cancelled')}
                    className="focus-ring inline-flex min-h-11 items-center rounded-xl bg-rose-600 px-3.5 text-xs font-bold text-white transition-colors hover:bg-rose-700 disabled:opacity-60"
                  >
                    {isUpdating ? 'Cancelling...' : 'Confirm Cancel'}
                  </button>
                </div>
              </div>
            ) : order.status === 'pending' ? (
              <div className="flex items-center gap-2">
                <button
                  id={`admin-order-mark-paid-${order.id}`}
                  type="button"
                  disabled={isUpdating}
                  onClick={() => void handleStatusChange('paid')}
                  style={{ backgroundColor: safeAccent, color: accentText }}
                  className="focus-ring inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-bold shadow-xs ring-1 ring-inset ring-black/8 transition-opacity hover:opacity-95 active:scale-[0.99] disabled:opacity-60"
                >
                  <svg
                    className="h-4 w-4 shrink-0"
                    viewBox="0 0 20 20"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    aria-hidden="true"
                  >
                    <path d="M4.5 10.5 8 14l7.5-8" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  <span>{isUpdating ? 'Saving...' : 'Mark Paid'}</span>
                </button>

                <button
                  id={`admin-order-cancel-${order.id}`}
                  type="button"
                  disabled={isUpdating}
                  onClick={() => setConfirmCancel(true)}
                  className="focus-ring inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl border border-stone-200 bg-white px-3.5 text-xs font-semibold text-stone-600 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-50"
                >
                  Cancel
                </button>
              </div>
            ) : order.status === 'paid' ? (
              <div className="flex items-center gap-2">
                <button
                  id={`admin-order-mark-delivered-${order.id}`}
                  type="button"
                  disabled={isUpdating}
                  onClick={() => void handleStatusChange('delivered')}
                  style={{ backgroundColor: safeAccent, color: accentText }}
                  className="focus-ring inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-bold shadow-xs ring-1 ring-inset ring-black/8 transition-opacity hover:opacity-95 active:scale-[0.99] disabled:opacity-60"
                >
                  <svg
                    className="h-4 w-4 shrink-0"
                    viewBox="0 0 20 20"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    aria-hidden="true"
                  >
                    <path d="M4.5 10.5 8 14l7.5-8" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  <span>{isUpdating ? 'Saving...' : 'Mark Delivered'}</span>
                </button>

                <button
                  id={`admin-order-cancel-${order.id}`}
                  type="button"
                  disabled={isUpdating}
                  onClick={() => setConfirmCancel(true)}
                  className="focus-ring inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl border border-stone-200 bg-white px-3.5 text-xs font-semibold text-stone-600 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-50"
                >
                  Cancel
                </button>
              </div>
            ) : order.status === 'delivered' ? (
              <div className="flex min-h-11 items-center justify-between gap-2 rounded-xl border border-emerald-600/20 bg-emerald-50/60 px-3.5">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-900">
                  <svg
                    className="h-4 w-4 shrink-0 text-emerald-600"
                    viewBox="0 0 20 20"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.3"
                    aria-hidden="true"
                  >
                    <path d="M4.5 10.5 8 14l7.5-8" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  <span>Delivered &amp; Completed</span>
                </span>

                <button
                  type="button"
                  onClick={() => setIsExpanded((current) => !current)}
                  className="focus-ring inline-flex min-h-11 items-center rounded-lg px-2 text-xs font-semibold text-emerald-800 transition-colors hover:text-emerald-950"
                >
                  {isExpanded ? 'Hide options' : 'Edit status'}
                </button>
              </div>
            ) : (
              <button
                id={`admin-order-reopen-${order.id}`}
                type="button"
                disabled={isUpdating}
                onClick={() => void handleStatusChange('pending')}
                className="focus-ring inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-stone-200 bg-white px-3.5 text-xs font-semibold text-stone-800 transition-colors hover:bg-stone-100 disabled:opacity-60"
              >
                {isUpdating ? 'Restoring...' : 'Reopen as Pending'}
              </button>
            )}
          </>
        )}
      </div>
    </article>
  );
}
