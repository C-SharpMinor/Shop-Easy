import { formatNaira } from '@shared/formatNaira';
import type { CreateOrderRequest, DeliveryZone, Product, VendorPublic } from '@shared/types';
import { type FormEvent, useEffect, useState } from 'react';
import type { StoredBuyerProfile } from '../../lib/cartStorage';
import {
  type CheckoutFieldErrors,
  hasCheckoutErrors,
  isPickupZone,
  MAX_CHECKOUT_ADDRESS_LENGTH,
  MAX_CHECKOUT_NAME_LENGTH,
  MAX_CHECKOUT_NOTES_LENGTH,
  MAX_CHECKOUT_PHONE_LENGTH,
  validateCheckoutForm,
} from '../../lib/checkoutValidation';
import { getContrastTextColor, getSafeAccentColor } from '../../lib/theme';
import { QuantityStepper } from './QuantityStepper';

export interface ResolvedCartItem {
  product: Product;
  qty: number;
}

interface CheckoutDrawerProps {
  vendor: VendorPublic;
  items: ResolvedCartItem[];
  subtotal: number;
  selectedZoneLabel: string;
  onSelectZone: (label: string) => void;
  buyerProfile: StoredBuyerProfile;
  onBuyerProfileChange: (next: StoredBuyerProfile) => void;
  orderNotes: string;
  onOrderNotesChange: (value: string) => void;
  onIncrementItem: (productId: string) => void;
  onDecrementItem: (productId: string) => void;
  onClearCart: () => void;
  onSubmitOrder: (payload: CreateOrderRequest) => Promise<void>;
  isSubmitting: boolean;
  submitError: string | null;
  onClearSubmitError: () => void;
  onClose: () => void;
}

const FALLBACK_ZONE: DeliveryZone = { label: 'Standard Delivery', fee: 0 };

export function CheckoutDrawer({
  vendor,
  items,
  subtotal,
  selectedZoneLabel,
  onSelectZone,
  buyerProfile,
  onBuyerProfileChange,
  orderNotes,
  onOrderNotesChange,
  onIncrementItem,
  onDecrementItem,
  onClearCart,
  onSubmitOrder,
  isSubmitting,
  submitError,
  onClearSubmitError,
  onClose,
}: CheckoutDrawerProps) {
  const [fieldErrors, setFieldErrors] = useState<CheckoutFieldErrors>({});
  const [confirmClearOrder, setConfirmClearOrder] = useState(false);

  const hasVendorZones = vendor.delivery_zones.length > 0;
  const zones: DeliveryZone[] = hasVendorZones ? vendor.delivery_zones : [FALLBACK_ZONE];

  const activeZone: DeliveryZone | null = hasVendorZones
    ? (zones.find((zone) => zone.label === selectedZoneLabel) ?? null)
    : FALLBACK_ZONE;
  const deliveryFee = activeZone ? activeZone.fee : 0;
  const grandTotal = subtotal + deliveryFee;
  const pickupSelected = activeZone ? isPickupZone(activeZone.label) : false;
  const totalItemCount = items.reduce((sum, entry) => sum + entry.qty, 0);

  const safeAccent = getSafeAccentColor(vendor.accent_color);
  const accentText = getContrastTextColor(safeAccent);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isSubmitting) {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isSubmitting, onClose]);

  useEffect(() => {
    if (submitError) {
      document
        .getElementById('checkout-submit-error')
        ?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [submitError]);

  const clearError = (field: keyof CheckoutFieldErrors) => {
    if (submitError) {
      onClearSubmitError();
    }
    setFieldErrors((prev) => {
      if (!prev[field]) {
        return prev;
      }
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const handleZoneChange = (label: string) => {
    onSelectZone(label);
    if (submitError) {
      onClearSubmitError();
    }
    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next.deliveryZone;
      if (isPickupZone(label)) {
        delete next.deliveryAddress;
      }
      return next;
    });
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) {
      return;
    }

    const errors = validateCheckoutForm(
      {
        customerName: buyerProfile.customerName,
        customerPhone: buyerProfile.customerPhone,
        deliveryZone: activeZone?.label ?? '',
        deliveryAddress: buyerProfile.deliveryAddress,
        orderNotes,
        itemCount: totalItemCount,
        distinctItemCount: items.length,
      },
      zones,
    );

    if (hasCheckoutErrors(errors)) {
      setFieldErrors(errors);

      const firstErrorId = errors.deliveryZone
        ? 'checkout-zone-0'
        : errors.customerName
          ? 'checkout-customer-name'
          : errors.customerPhone
            ? 'checkout-customer-phone'
            : errors.deliveryAddress
              ? 'checkout-delivery-address'
              : errors.orderNotes
                ? 'checkout-order-notes'
                : null;
      if (firstErrorId) {
        document.getElementById(firstErrorId)?.focus();
      }
      return;
    }

    if (!activeZone) {
      return;
    }

    setFieldErrors({});
    const trimmedNotes = orderNotes.trim();
    const payload: CreateOrderRequest = {
      customerName: buyerProfile.customerName.trim(),
      customerPhone: buyerProfile.customerPhone.trim(),
      deliveryZone: activeZone.label,
      deliveryAddress: pickupSelected ? '' : buyerProfile.deliveryAddress.trim(),
      ...(trimmedNotes ? { orderNotes: trimmedNotes } : {}),
      items: items.map(({ product, qty }) => ({
        productId: product.id,
        qty,
      })),
    };

    await onSubmitOrder(payload);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="checkout-drawer-title"
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4"
    >
      <div
        onClick={() => {
          if (!isSubmitting) {
            onClose();
          }
        }}
        className="animate-fade-in fixed inset-0 bg-stone-950/50 backdrop-blur-[2px]"
        aria-hidden="true"
      />

      <div className="surface-sheet animate-sheet-up relative z-10 flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl sm:rounded-3xl">
        <div className="flex items-center justify-center pt-2.5 pb-1 sm:hidden" aria-hidden="true">
          <span className="h-1 w-9 rounded-full bg-stone-300/90" />
        </div>

        <header className="flex items-center justify-between gap-3 border-b border-stone-200/85 px-5 py-3.5">
          <div>
            <h2
              id="checkout-drawer-title"
              className="font-display text-lg font-extrabold tracking-[-0.02em] text-stone-950"
            >
              Review Your Order
            </h2>
            <p className="font-price text-xs font-medium text-stone-600">
              {vendor.name} · {totalItemCount} {totalItemCount === 1 ? 'item' : 'items'}
            </p>
          </div>

          <button
            id="checkout-drawer-close"
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            aria-label="Close order drawer"
            className="focus-ring flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-stone-200/80 bg-stone-100/90 text-stone-700 transition-colors hover:bg-stone-200 hover:text-stone-950 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <svg
              className="h-5 w-5"
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <path d="M5.5 5.5l9 9M14.5 5.5l-9 9" strokeLinecap="round" />
            </svg>
          </button>
        </header>

        {items.length === 0 ? (
          <div className="space-y-4 px-5 py-10 text-center">
            {submitError ? (
              <div
                id="checkout-submit-error"
                role="alert"
                className="rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-left text-xs leading-relaxed font-medium text-rose-900"
              >
                {submitError}
              </div>
            ) : null}

            <div>
              <p className="font-display text-base font-bold text-stone-900">Your order is empty</p>
              <p className="mt-1 text-sm text-stone-600">
                Add items from {vendor.name}&apos;s price sheet to build your WhatsApp order.
              </p>
            </div>
            <button
              id="checkout-empty-continue"
              type="button"
              onClick={onClose}
              className="focus-ring inline-flex min-h-12 items-center justify-center rounded-xl bg-stone-900 px-6 text-sm font-semibold text-white transition-colors hover:bg-stone-800"
            >
              Back to Products
            </button>
          </div>
        ) : (
          <form
            id="checkout-order-form"
            onSubmit={handleSubmit}
            noValidate
            className="flex min-h-0 flex-1 flex-col"
          >
            <div className="min-h-0 flex-1 space-y-6 overflow-y-auto overscroll-contain px-5 py-5">
              {submitError ? (
                <section
                  id="checkout-submit-error"
                  role="alert"
                  className="flex items-start justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs leading-relaxed font-medium text-rose-900"
                >
                  <span className="min-w-0 flex-1">{submitError}</span>
                  <button
                    type="button"
                    onClick={onClearSubmitError}
                    className="focus-ring inline-flex min-h-11 shrink-0 items-center rounded-xl px-2.5 text-xs font-bold text-rose-800 transition-colors hover:bg-rose-100"
                  >
                    Dismiss
                  </button>
                </section>
              ) : null}

              {/* Selected Order Items */}
              <section aria-label="Selected items">
                {confirmClearOrder ? (
                  <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50/75 px-3 py-2">
                    <p className="text-xs font-semibold text-rose-900">
                      Clear all items from order?
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        id="checkout-clear-keep"
                        type="button"
                        disabled={isSubmitting}
                        onClick={() => setConfirmClearOrder(false)}
                        className="focus-ring inline-flex min-h-11 items-center rounded-xl border border-stone-200 bg-white px-3.5 text-xs font-semibold text-stone-700 transition-colors hover:bg-stone-100"
                      >
                        Keep
                      </button>
                      <button
                        id="checkout-clear-confirm"
                        type="button"
                        disabled={isSubmitting}
                        onClick={() => {
                          setConfirmClearOrder(false);
                          onClearSubmitError();
                          onClearCart();
                        }}
                        className="focus-ring inline-flex min-h-11 items-center rounded-xl bg-rose-600 px-3.5 text-xs font-bold text-white transition-colors hover:bg-rose-700 disabled:opacity-60"
                      >
                        Confirm clear
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <h3 className="font-display text-xs font-bold tracking-[0.04em] text-stone-600 uppercase">
                      Items ({totalItemCount})
                    </h3>
                    <button
                      id="checkout-clear-cart"
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => setConfirmClearOrder(true)}
                      className="focus-ring inline-flex min-h-11 items-center rounded-lg px-2.5 text-xs font-semibold text-stone-500 transition-colors hover:bg-stone-100 hover:text-rose-700 disabled:opacity-50"
                    >
                      Clear order
                    </button>
                  </div>
                )}

                <ul className="surface-card divide-y divide-stone-100 overflow-hidden">
                  {items.map(({ product, qty }) => (
                    <li key={product.id} className="flex items-center justify-between gap-3 p-3.5">
                      <div className="min-w-0 flex-1">
                        <p className="font-display line-clamp-2 text-[13.5px] leading-snug font-bold tracking-[-0.01em] text-stone-900 sm:text-sm">
                          {product.name}
                        </p>
                        <p className="font-price mt-0.5 text-xs text-stone-500">
                          {qty === 1 ? (
                            <span className="font-semibold text-stone-800">
                              {formatNaira(product.price_ngn)}
                            </span>
                          ) : (
                            <>
                              <span>
                                {formatNaira(product.price_ngn)} × {qty}
                              </span>{' '}
                              ·{' '}
                              <span className="font-semibold text-stone-800">
                                {formatNaira(product.price_ngn * qty)}
                              </span>
                            </>
                          )}
                        </p>
                      </div>

                      <QuantityStepper
                        quantity={qty}
                        productName={product.name}
                        accentColor={vendor.accent_color}
                        idPrefix={`drawer-item-${product.id}`}
                        onIncrement={() => {
                          if (!isSubmitting) {
                            onIncrementItem(product.id);
                          }
                        }}
                        onDecrement={() => {
                          if (!isSubmitting) {
                            onDecrementItem(product.id);
                          }
                        }}
                      />
                    </li>
                  ))}
                </ul>
                {fieldErrors.items ? (
                  <p role="alert" className="mt-2 text-xs font-medium text-rose-600">
                    {fieldErrors.items}
                  </p>
                ) : null}
              </section>

              {/* Delivery Zone Selector */}
              <fieldset className="space-y-2.5" disabled={isSubmitting}>
                <legend className="font-display text-xs font-bold tracking-[0.04em] text-stone-600 uppercase">
                  Delivery / Pickup Zone <span className="text-rose-600">*</span>
                </legend>

                {!activeZone && !fieldErrors.deliveryZone ? (
                  <p className="text-xs font-medium text-stone-600">
                    Choose your delivery area or pickup option below:
                  </p>
                ) : null}

                <div className="space-y-2">
                  {zones.map((zone, index) => {
                    const checked = activeZone?.label === zone.label;
                    const zoneInputId = `checkout-zone-${index}`;

                    return (
                      <label
                        key={`${zone.label}-${index}`}
                        htmlFor={zoneInputId}
                        className={`flex min-h-12 cursor-pointer items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 transition-colors ${
                          checked
                            ? 'border-stone-900 bg-stone-50/90 shadow-[inset_0_0_0_1px_#1c1917]'
                            : 'border-stone-200 bg-white hover:border-stone-300'
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-3">
                          <input
                            id={zoneInputId}
                            type="radio"
                            name="deliveryZone"
                            value={zone.label}
                            checked={checked}
                            onChange={() => handleZoneChange(zone.label)}
                            className="h-4 w-4 shrink-0 accent-stone-900"
                          />
                          <span className="min-w-0 text-sm font-medium text-stone-900">
                            {zone.label}
                          </span>
                        </span>

                        <span
                          className={`font-price shrink-0 text-sm font-bold ${
                            zone.fee === 0 ? 'text-emerald-700' : 'text-stone-950'
                          }`}
                        >
                          {zone.fee === 0 ? 'Free' : formatNaira(zone.fee)}
                        </span>
                      </label>
                    );
                  })}
                </div>

                {fieldErrors.deliveryZone ? (
                  <p role="alert" className="text-xs font-medium text-rose-600">
                    {fieldErrors.deliveryZone}
                  </p>
                ) : null}
              </fieldset>

              {/* Buyer Details */}
              <fieldset
                aria-label="Customer details"
                disabled={isSubmitting}
                className="space-y-3.5"
              >
                <legend className="font-display text-xs font-bold tracking-[0.04em] text-stone-600 uppercase">
                  Your Details
                </legend>

                <div>
                  <label
                    htmlFor="checkout-customer-name"
                    className="mb-1 block text-xs font-semibold text-stone-700"
                  >
                    Full Name <span className="text-rose-600">*</span>
                  </label>
                  <input
                    id="checkout-customer-name"
                    type="text"
                    autoComplete="name"
                    maxLength={MAX_CHECKOUT_NAME_LENGTH}
                    required
                    value={buyerProfile.customerName}
                    onChange={(event) => {
                      clearError('customerName');
                      onBuyerProfileChange({
                        ...buyerProfile,
                        customerName: event.target.value,
                      });
                    }}
                    placeholder="e.g. Tunde Adebayo"
                    aria-invalid={Boolean(fieldErrors.customerName)}
                    className="input-field h-11 w-full px-3.5 text-base text-stone-900 disabled:bg-stone-50 sm:text-sm"
                  />
                  {fieldErrors.customerName ? (
                    <p role="alert" className="mt-1 text-xs font-medium text-rose-600">
                      {fieldErrors.customerName}
                    </p>
                  ) : null}
                </div>

                <div>
                  <label
                    htmlFor="checkout-customer-phone"
                    className="mb-1 block text-xs font-semibold text-stone-700"
                  >
                    Phone / WhatsApp Number <span className="text-rose-600">*</span>
                  </label>
                  <input
                    id="checkout-customer-phone"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    maxLength={MAX_CHECKOUT_PHONE_LENGTH}
                    required
                    value={buyerProfile.customerPhone}
                    onChange={(event) => {
                      clearError('customerPhone');
                      onBuyerProfileChange({
                        ...buyerProfile,
                        customerPhone: event.target.value,
                      });
                    }}
                    placeholder="e.g. 0803 123 4567"
                    aria-invalid={Boolean(fieldErrors.customerPhone)}
                    className="input-field h-11 w-full px-3.5 text-base text-stone-900 disabled:bg-stone-50 sm:text-sm"
                  />
                  {fieldErrors.customerPhone ? (
                    <p role="alert" className="mt-1 text-xs font-medium text-rose-600">
                      {fieldErrors.customerPhone}
                    </p>
                  ) : null}
                </div>

                {pickupSelected && activeZone ? (
                  <div className="flex items-start gap-2.5 rounded-xl border border-emerald-600/25 bg-emerald-50/85 px-3.5 py-2.5 text-xs leading-relaxed font-medium text-emerald-950">
                    <svg
                      className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700"
                      viewBox="0 0 20 20"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      aria-hidden="true"
                    >
                      <path
                        d="M4.5 10.5 8 14l7.5-8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                    <span>
                      Pickup selected ({activeZone.label}) — no delivery address required.
                    </span>
                  </div>
                ) : (
                  <div>
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <label
                        htmlFor="checkout-delivery-address"
                        className="text-xs font-semibold text-stone-700"
                      >
                        Delivery Address <span className="text-rose-600">*</span>
                      </label>
                      {buyerProfile.deliveryAddress.length > 200 ? (
                        <span className="font-price text-[11px] text-stone-500">
                          {buyerProfile.deliveryAddress.trim().length}/{MAX_CHECKOUT_ADDRESS_LENGTH}
                        </span>
                      ) : null}
                    </div>
                    <textarea
                      id="checkout-delivery-address"
                      rows={2}
                      autoComplete="street-address"
                      maxLength={MAX_CHECKOUT_ADDRESS_LENGTH}
                      required
                      value={buyerProfile.deliveryAddress}
                      onChange={(event) => {
                        clearError('deliveryAddress');
                        onBuyerProfileChange({
                          ...buyerProfile,
                          deliveryAddress: event.target.value,
                        });
                      }}
                      placeholder="House/flat number, street name, estate or nearest landmark"
                      aria-invalid={Boolean(fieldErrors.deliveryAddress)}
                      className="input-field w-full px-3.5 py-2.5 text-base text-stone-900 disabled:bg-stone-50 sm:text-sm"
                    />
                    {fieldErrors.deliveryAddress ? (
                      <p role="alert" className="mt-1 text-xs font-medium text-rose-600">
                        {fieldErrors.deliveryAddress}
                      </p>
                    ) : null}
                  </div>
                )}

                <div>
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <label
                      htmlFor="checkout-order-notes"
                      className="text-xs font-semibold text-stone-700"
                    >
                      Order Notes <span className="font-normal text-stone-500">(optional)</span>
                    </label>
                    {orderNotes.length > 300 ? (
                      <span className="font-price text-[11px] text-stone-500">
                        {orderNotes.trim().length}/{MAX_CHECKOUT_NOTES_LENGTH}
                      </span>
                    ) : null}
                  </div>
                  <textarea
                    id="checkout-order-notes"
                    rows={2}
                    maxLength={MAX_CHECKOUT_NOTES_LENGTH}
                    value={orderNotes}
                    onChange={(event) => {
                      clearError('orderNotes');
                      onOrderNotesChange(event.target.value);
                    }}
                    placeholder={vendor.order_notes_placeholder}
                    aria-invalid={Boolean(fieldErrors.orderNotes)}
                    className="input-field w-full px-3.5 py-2.5 text-base text-stone-900 disabled:bg-stone-50 sm:text-sm"
                  />
                  {fieldErrors.orderNotes ? (
                    <p role="alert" className="mt-1 text-xs font-medium text-rose-600">
                      {fieldErrors.orderNotes}
                    </p>
                  ) : null}
                </div>
              </fieldset>

              {/* Price Breakdown */}
              <section
                aria-label="Order totals"
                className="space-y-2 rounded-2xl border border-stone-200/95 bg-stone-50/90 p-4 text-sm"
              >
                <div className="flex items-center justify-between text-stone-600">
                  <span>Subtotal</span>
                  <span className="font-price font-semibold text-stone-900">
                    {formatNaira(subtotal)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-stone-600">
                  <span className="min-w-0 truncate pr-3">
                    {!activeZone
                      ? 'Delivery / Pickup'
                      : pickupSelected
                        ? 'Pickup'
                        : `Delivery (${activeZone.label})`}
                  </span>
                  <span
                    className={`font-price shrink-0 font-semibold ${
                      !activeZone
                        ? 'text-xs font-medium text-stone-500'
                        : deliveryFee === 0
                          ? 'text-emerald-700'
                          : 'text-stone-900'
                    }`}
                  >
                    {!activeZone
                      ? 'Select zone'
                      : deliveryFee === 0
                        ? 'Free'
                        : formatNaira(deliveryFee)}
                  </span>
                </div>
                <div className="flex items-center justify-between border-t border-stone-200 pt-2.5 text-base font-extrabold text-stone-950">
                  <span>Total</span>
                  <span className="font-price">{formatNaira(grandTotal)}</span>
                </div>
              </section>
            </div>

            <footer className="border-t border-stone-200/85 bg-white px-5 pt-2.5 pb-[max(0.875rem,env(safe-area-inset-bottom))]">
              <p className="mb-2 text-center text-[11.5px] leading-snug font-medium text-stone-600">
                No card needed — we log your order code first, then open WhatsApp. Bank details
                appear on the next screen.
              </p>
              <button
                id="checkout-submit-whatsapp"
                type="submit"
                disabled={isSubmitting}
                style={{ backgroundColor: safeAccent, color: accentText }}
                className="focus-ring inline-flex min-h-12 w-full items-center justify-center gap-1.5 rounded-xl px-4 text-[13.5px] font-bold whitespace-nowrap shadow-xs ring-1 ring-inset ring-black/8 transition-opacity hover:opacity-95 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-70 sm:gap-2 sm:px-5 sm:text-sm"
              >
                {isSubmitting ? (
                  <>
                    <span
                      className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
                      aria-hidden="true"
                    />
                    <span>Placing order...</span>
                  </>
                ) : (
                  <>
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
                    </svg>
                    <span>Send Order on WhatsApp</span>
                    <span className="font-price opacity-90">· {formatNaira(grandTotal)}</span>
                  </>
                )}
              </button>
            </footer>
          </form>
        )}
      </div>
    </div>
  );
}
