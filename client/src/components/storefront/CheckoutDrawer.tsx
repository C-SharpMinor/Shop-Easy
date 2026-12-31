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

  const zones: DeliveryZone[] =
    vendor.delivery_zones.length > 0 ? vendor.delivery_zones : [FALLBACK_ZONE];

  const activeZone = zones.find((zone) => zone.label === selectedZoneLabel) ?? zones[0];
  const deliveryFee = activeZone.fee;
  const grandTotal = subtotal + deliveryFee;
  const pickupSelected = isPickupZone(activeZone.label);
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
        deliveryZone: activeZone.label,
        deliveryAddress: buyerProfile.deliveryAddress,
        orderNotes,
        itemCount: totalItemCount,
        distinctItemCount: items.length,
      },
      zones,
    );

    if (hasCheckoutErrors(errors)) {
      setFieldErrors(errors);

      const firstErrorId = errors.customerName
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

      <div className="animate-sheet-up relative z-10 flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl">
        <div className="flex items-center justify-center pt-2.5 sm:hidden" aria-hidden="true">
          <span className="h-1 w-10 rounded-full bg-stone-200" />
        </div>

        <header className="flex items-center justify-between gap-3 border-b border-stone-200/80 px-5 py-3.5">
          <div>
            <h2
              id="checkout-drawer-title"
              className="font-display text-lg font-extrabold tracking-tight text-stone-950"
            >
              Review Your Order
            </h2>
            <p className="text-xs font-medium text-stone-500">
              {vendor.name} · {totalItemCount} {totalItemCount === 1 ? 'item' : 'items'}
            </p>
          </div>

          <button
            id="checkout-drawer-close"
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            aria-label="Close order drawer"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-stone-100 text-stone-700 transition-colors hover:bg-stone-200 hover:text-stone-950 disabled:cursor-not-allowed disabled:opacity-50"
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
              <p className="mt-1 text-sm text-stone-500">
                Add items from {vendor.name}&apos;s price sheet to build your WhatsApp order.
              </p>
            </div>
            <button
              id="checkout-empty-continue"
              type="button"
              onClick={onClose}
              className="inline-flex min-h-12 items-center justify-center rounded-xl bg-stone-900 px-6 text-sm font-semibold text-white hover:bg-stone-800"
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
            <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-5 py-5">
              {/* Cart Items */}
              <section aria-label="Selected items">
                <div className="mb-2.5 flex items-center justify-between gap-2">
                  <h3 className="font-display text-xs font-bold tracking-wider text-stone-500 uppercase">
                    Items ({totalItemCount})
                  </h3>
                  <button
                    id="checkout-clear-cart"
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => {
                      onClearSubmitError();
                      onClearCart();
                    }}
                    className="inline-flex min-h-11 items-center rounded-lg px-2 text-xs font-semibold text-stone-500 transition-colors hover:bg-stone-100 hover:text-rose-700 disabled:opacity-50"
                  >
                    Clear cart
                  </button>
                </div>

                <ul className="divide-y divide-stone-100 rounded-2xl border border-stone-200/90 bg-white">
                  {items.map(({ product, qty }) => (
                    <li key={product.id} className="flex items-center justify-between gap-3 p-3">
                      <div className="min-w-0 flex-1">
                        <p className="font-display truncate text-sm font-bold text-stone-900">
                          {product.name}
                        </p>
                        <p className="font-price mt-0.5 text-xs text-stone-500">
                          {formatNaira(product.price_ngn)} each ·{' '}
                          <span className="font-semibold text-stone-800">
                            {formatNaira(product.price_ngn * qty)}
                          </span>
                        </p>
                      </div>

                      <QuantityStepper
                        quantity={qty}
                        productName={product.name}
                        accentColor={vendor.accent_color}
                        idPrefix={`drawer-item-${product.id}`}
                        onIncrement={() => {
                          if (!isSubmitting) {
                            onClearSubmitError();
                            onIncrementItem(product.id);
                          }
                        }}
                        onDecrement={() => {
                          if (!isSubmitting) {
                            onClearSubmitError();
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
                <legend className="font-display text-xs font-bold tracking-wider text-stone-500 uppercase">
                  Delivery / Pickup Zone
                </legend>

                <div className="space-y-2">
                  {zones.map((zone, index) => {
                    const checked = zone.label === activeZone.label;
                    const zoneInputId = `checkout-zone-${index}`;

                    return (
                      <label
                        key={`${zone.label}-${index}`}
                        htmlFor={zoneInputId}
                        className={`flex min-h-12 cursor-pointer items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 transition-all ${
                          checked
                            ? 'border-stone-900 bg-stone-50 ring-1 ring-stone-900'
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

                        <span className="font-price shrink-0 text-sm font-bold text-stone-900">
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
                <legend className="font-display text-xs font-bold tracking-wider text-stone-500 uppercase">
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
                    className={`h-11 w-full rounded-xl border bg-white px-3.5 text-base text-stone-900 transition-colors placeholder:text-stone-400 focus:outline-none disabled:bg-stone-50 sm:text-sm ${
                      fieldErrors.customerName
                        ? 'border-rose-500 focus:border-rose-600'
                        : 'border-stone-200 focus:border-stone-500'
                    }`}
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
                    className={`h-11 w-full rounded-xl border bg-white px-3.5 text-base text-stone-900 transition-colors placeholder:text-stone-400 focus:outline-none disabled:bg-stone-50 sm:text-sm ${
                      fieldErrors.customerPhone
                        ? 'border-rose-500 focus:border-rose-600'
                        : 'border-stone-200 focus:border-stone-500'
                    }`}
                  />
                  {fieldErrors.customerPhone ? (
                    <p role="alert" className="mt-1 text-xs font-medium text-rose-600">
                      {fieldErrors.customerPhone}
                    </p>
                  ) : null}
                </div>

                {pickupSelected ? (
                  <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/70 px-3.5 py-2.5 text-xs font-medium text-emerald-900">
                    Pickup selected ({activeZone.label}) — no delivery address required.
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
                        <span className="font-price text-[11px] text-stone-400">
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
                      className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-base text-stone-900 transition-colors placeholder:text-stone-400 focus:outline-none disabled:bg-stone-50 sm:text-sm ${
                        fieldErrors.deliveryAddress
                          ? 'border-rose-500 focus:border-rose-600'
                          : 'border-stone-200 focus:border-stone-500'
                      }`}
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
                      Order Notes <span className="font-normal text-stone-400">(optional)</span>
                    </label>
                    {orderNotes.length > 300 ? (
                      <span className="font-price text-[11px] text-stone-400">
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
                    className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-base text-stone-900 transition-colors placeholder:text-stone-400 focus:outline-none disabled:bg-stone-50 sm:text-sm ${
                      fieldErrors.orderNotes
                        ? 'border-rose-500 focus:border-rose-600'
                        : 'border-stone-200 focus:border-stone-500'
                    }`}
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
                className="space-y-2 rounded-2xl border border-stone-200/90 bg-stone-50 p-4 text-sm"
              >
                <div className="flex items-center justify-between text-stone-600">
                  <span>Subtotal</span>
                  <span className="font-price font-semibold text-stone-900">
                    {formatNaira(subtotal)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-stone-600">
                  <span className="min-w-0 truncate pr-3">Delivery ({activeZone.label})</span>
                  <span className="font-price shrink-0 font-semibold text-stone-900">
                    {deliveryFee === 0 ? 'Free' : formatNaira(deliveryFee)}
                  </span>
                </div>
                <div className="flex items-center justify-between border-t border-stone-200 pt-2.5 text-base font-extrabold text-stone-950">
                  <span>Total</span>
                  <span className="font-price">{formatNaira(grandTotal)}</span>
                </div>
              </section>

              {vendor.bank_details.trim() ? (
                <section
                  aria-label="Vendor payment details"
                  className="rounded-2xl border border-stone-200/80 bg-white p-4"
                >
                  <p className="text-[11px] font-bold tracking-wider text-stone-500 uppercase">
                    Bank Transfer Details
                  </p>
                  <p className="mt-1 text-sm font-medium whitespace-pre-line text-stone-800">
                    {vendor.bank_details}
                  </p>
                  <p className="mt-1 text-xs text-stone-500">
                    Transfer only after confirming your order on WhatsApp.
                  </p>
                </section>
              ) : null}

              {submitError ? (
                <section
                  id="checkout-submit-error"
                  role="alert"
                  className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs leading-relaxed font-medium text-rose-900"
                >
                  {submitError}
                </section>
              ) : null}
            </div>

            <footer className="border-t border-stone-200/80 bg-white px-5 pt-3 pb-[max(0.85rem,env(safe-area-inset-bottom))]">
              <button
                id="checkout-submit-whatsapp"
                type="submit"
                disabled={isSubmitting}
                style={{ backgroundColor: safeAccent, color: accentText }}
                className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl px-5 text-sm font-bold shadow-xs transition-all hover:opacity-95 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-70"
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
