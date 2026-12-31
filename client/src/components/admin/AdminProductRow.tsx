import { formatNaira } from '@shared/formatNaira';
import type { Product } from '@shared/types';
import { type FormEvent, useEffect, useRef, useState } from 'react';

interface AdminProductRowProps {
  product: Product;
  isTogglingStock: boolean;
  isDeleting: boolean;
  onToggleStock: (product: Product) => void;
  onSavePrice: (product: Product, nextPriceNgn: number) => Promise<void>;
  onEdit: (product: Product) => void;
  onDelete: (product: Product) => Promise<void>;
}

export function AdminProductRow({
  product,
  isTogglingStock,
  isDeleting,
  onToggleStock,
  onSavePrice,
  onEdit,
  onDelete,
}: AdminProductRowProps) {
  const [failedImageUrl, setFailedImageUrl] = useState<string | null>(null);
  const [isEditingPrice, setIsEditingPrice] = useState(false);
  const [priceDraft, setPriceDraft] = useState(String(product.price_ngn));
  const [isSavingPrice, setIsSavingPrice] = useState(false);
  const [priceError, setPriceError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const priceInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isEditingPrice) {
      priceInputRef.current?.focus();
      priceInputRef.current?.select();
    }
  }, [isEditingPrice]);

  const showImage = Boolean(product.image_url) && failedImageUrl !== product.image_url;

  const startPriceEdit = () => {
    setConfirmDelete(false);
    setPriceDraft(String(product.price_ngn));
    setPriceError(null);
    setIsEditingPrice(true);
  };

  const cancelPriceEdit = () => {
    setIsEditingPrice(false);
    setPriceError(null);
    setPriceDraft(String(product.price_ngn));
  };

  const handlePriceSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSavingPrice) {
      return;
    }

    const digits = priceDraft.replace(/[^\d]/g, '');
    if (!digits) {
      setPriceError('Enter a valid whole Naira price.');
      return;
    }

    const parsed = Number.parseInt(digits, 10);
    if (!Number.isSafeInteger(parsed) || parsed < 0 || parsed > 100_000_000) {
      setPriceError('Price must be between ₦0 and ₦100,000,000.');
      return;
    }

    if (parsed === product.price_ngn) {
      setIsEditingPrice(false);
      setPriceError(null);
      return;
    }

    setIsSavingPrice(true);
    setPriceError(null);
    try {
      await onSavePrice(product, parsed);
      setIsEditingPrice(false);
    } catch (error: unknown) {
      setPriceError(error instanceof Error ? error.message : 'Could not update price.');
    } finally {
      setIsSavingPrice(false);
    }
  };

  return (
    <article
      id={`admin-product-row-${product.id}`}
      className={`rounded-2xl border p-3.5 transition-colors ${
        product.in_stock
          ? 'border-stone-200/95 bg-white shadow-(--shadow-card)'
          : 'border-stone-200/75 bg-stone-100/55'
      }`}
    >
      <div className="flex items-start gap-3">
        <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-stone-200/85 bg-stone-100">
          {showImage && product.image_url ? (
            <img
              src={product.image_url}
              alt={product.name}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => setFailedImageUrl(product.image_url)}
              className={`h-full w-full object-cover ${
                product.in_stock ? '' : 'opacity-60 grayscale-[45%]'
              }`}
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-stone-500">
              <svg
                className="h-5 w-5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                aria-hidden="true"
              >
                <path
                  d="M6.5 9h11l-1 10.5a2 2 0 0 1-2 1.8H9.5a2 2 0 0 1-2-1.8L6.5 9Z"
                  strokeLinejoin="round"
                />
                <path d="M9.5 9V7a2.5 2.5 0 0 1 5 0v2" strokeLinecap="round" />
              </svg>
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <p className="truncate text-[11px] font-semibold tracking-[0.04em] text-stone-500 uppercase">
            {product.category}
          </p>
          <h2
            className={`font-display mt-0.5 line-clamp-2 text-sm leading-snug font-bold tracking-[-0.015em] ${
              product.in_stock ? 'text-stone-950' : 'text-stone-500'
            }`}
          >
            {product.name}
          </h2>
          <div className="mt-1.5">
            {product.in_stock ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-600/20 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap text-emerald-900">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" aria-hidden="true" />
                In Stock
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-stone-100 px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap text-stone-600">
                <span className="h-1.5 w-1.5 rounded-full bg-stone-400" aria-hidden="true" />
                Out of Stock
              </span>
            )}
          </div>
        </div>

        <button
          id={`admin-stock-toggle-${product.id}`}
          type="button"
          role="switch"
          aria-checked={product.in_stock}
          aria-label={`Mark ${product.name} as ${product.in_stock ? 'out of stock' : 'in stock'}`}
          disabled={isTogglingStock || isDeleting}
          onClick={() => onToggleStock(product)}
          className="group/switch flex min-h-11 shrink-0 items-center pl-2 focus:outline-none disabled:opacity-60"
        >
          <span
            className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors group-focus-visible/switch:ring-2 group-focus-visible/switch:ring-stone-900/30 group-focus-visible/switch:ring-offset-2 ${
              product.in_stock ? 'bg-emerald-600' : 'bg-stone-300'
            }`}
          >
            <span
              className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition-transform ${
                product.in_stock ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </span>
        </button>
      </div>

      <div className="mt-3 border-t border-stone-100 pt-2.5">
        {isEditingPrice ? (
          <form onSubmit={handlePriceSubmit} noValidate className="space-y-1.5">
            <div className="flex items-center gap-2">
              <div className="relative min-w-0 flex-1">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm font-bold text-stone-500"
                >
                  ₦
                </span>
                <input
                  ref={priceInputRef}
                  id={`admin-price-input-${product.id}`}
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  disabled={isSavingPrice}
                  value={priceDraft}
                  onChange={(event) => {
                    setPriceDraft(event.target.value.replace(/[^\d]/g, '').slice(0, 9));
                    if (priceError) setPriceError(null);
                  }}
                  onKeyDown={(event) => {
                    if (event.key === 'Escape') {
                      cancelPriceEdit();
                    }
                  }}
                  aria-label={`Price in Naira for ${product.name}`}
                  aria-invalid={Boolean(priceError)}
                  className="input-field font-price h-11 w-full pr-3 pl-7 text-base font-bold text-stone-950 sm:text-sm"
                />
              </div>

              <button
                id={`admin-price-save-${product.id}`}
                type="submit"
                disabled={isSavingPrice}
                className="focus-ring inline-flex h-11 shrink-0 items-center justify-center rounded-xl bg-stone-900 px-4 text-xs font-bold text-white transition-colors hover:bg-stone-800 disabled:opacity-60"
              >
                {isSavingPrice ? 'Saving...' : 'Save'}
              </button>

              <button
                id={`admin-price-cancel-${product.id}`}
                type="button"
                disabled={isSavingPrice}
                onClick={cancelPriceEdit}
                className="focus-ring inline-flex h-11 shrink-0 items-center justify-center rounded-xl border border-stone-200 bg-white px-3 text-xs font-semibold text-stone-600 transition-colors hover:bg-stone-100 hover:text-stone-900"
              >
                Cancel
              </button>
            </div>

            {priceError ? (
              <p role="alert" className="text-xs font-medium text-rose-600">
                {priceError}
              </p>
            ) : null}
          </form>
        ) : confirmDelete ? (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold text-rose-800">Delete this product?</p>
            <div className="flex items-center gap-2">
              <button
                id={`admin-delete-cancel-${product.id}`}
                type="button"
                disabled={isDeleting}
                onClick={() => setConfirmDelete(false)}
                className="focus-ring inline-flex min-h-11 items-center rounded-xl border border-stone-200 bg-white px-3.5 text-xs font-semibold text-stone-700 transition-colors hover:bg-stone-100"
              >
                Cancel
              </button>
              <button
                id={`admin-delete-confirm-${product.id}`}
                type="button"
                disabled={isDeleting}
                onClick={() => {
                  void onDelete(product);
                }}
                className="focus-ring inline-flex min-h-11 items-center rounded-xl bg-rose-600 px-3.5 text-xs font-bold text-white transition-colors hover:bg-rose-700 disabled:opacity-60"
              >
                {isDeleting ? 'Deleting...' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2">
            <button
              id={`admin-price-trigger-${product.id}`}
              type="button"
              onClick={startPriceEdit}
              disabled={isDeleting}
              aria-label={`Edit price for ${product.name}, currently ${formatNaira(product.price_ngn)}`}
              className="focus-ring inline-flex min-h-11 items-center gap-2 rounded-xl border border-stone-200/95 bg-stone-50/90 px-3 text-left transition-colors hover:border-stone-300 hover:bg-stone-100"
            >
              <span className="font-price text-sm font-extrabold text-stone-950">
                {formatNaira(product.price_ngn)}
              </span>
              <svg
                className="h-3.5 w-3.5 text-stone-500"
                viewBox="0 0 20 20"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                aria-hidden="true"
              >
                <path
                  d="M13.75 3.75a1.77 1.77 0 0 1 2.5 2.5L7.5 15l-3.5 1 1-3.5 8.75-8.75Z"
                  strokeLinejoin="round"
                />
              </svg>
            </button>

            <div className="flex items-center gap-2">
              <button
                id={`admin-edit-product-${product.id}`}
                type="button"
                disabled={isDeleting}
                onClick={() => onEdit(product)}
                className="focus-ring inline-flex min-h-11 items-center rounded-xl border border-stone-200 bg-white px-3.5 text-xs font-semibold text-stone-700 transition-colors hover:bg-stone-100 hover:text-stone-950"
              >
                Edit
              </button>

              <button
                id={`admin-delete-product-${product.id}`}
                type="button"
                disabled={isDeleting}
                onClick={() => setConfirmDelete(true)}
                aria-label={`Delete ${product.name}`}
                className="focus-ring inline-flex min-h-11 items-center rounded-xl border border-stone-200 bg-white px-3 text-xs font-semibold text-stone-600 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
              >
                Delete
              </button>
            </div>
          </div>
        )}
      </div>
    </article>
  );
}
