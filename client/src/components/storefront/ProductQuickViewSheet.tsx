import { formatNaira } from '@shared/formatNaira';
import type { Product } from '@shared/types';
import { useEffect, useState } from 'react';
import { getContrastTextColor, getSafeAccentColor } from '../../lib/theme';
import { QuantityStepper } from './QuantityStepper';

interface ProductQuickViewSheetProps {
  product: Product | null;
  vendorName: string;
  accentColor: string;
  quantity: number;
  onAdd: (productId: string) => void;
  onIncrement: (productId: string) => void;
  onDecrement: (productId: string) => void;
  onClose: () => void;
}

export function ProductQuickViewSheet({
  product,
  vendorName,
  accentColor,
  quantity,
  onAdd,
  onIncrement,
  onDecrement,
  onClose,
}: ProductQuickViewSheetProps) {
  const [failedImageUrl, setFailedImageUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!product) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [product, onClose]);

  if (!product) {
    return null;
  }

  const showImage = Boolean(product.image_url) && failedImageUrl !== product.image_url;
  const safeAccent = getSafeAccentColor(accentColor);
  const accentText = getContrastTextColor(safeAccent);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-view-product-title"
      className="fixed inset-0 z-40 flex items-end justify-center sm:items-center sm:p-4"
    >
      <div
        onClick={onClose}
        className="animate-fade-in fixed inset-0 bg-stone-950/50 backdrop-blur-[2px]"
        aria-hidden="true"
      />

      <div className="surface-sheet animate-sheet-up relative z-10 flex max-h-[90dvh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl sm:rounded-3xl">
        <div className="flex items-center justify-center pt-2.5 pb-1 sm:hidden" aria-hidden="true">
          <span className="h-1 w-9 rounded-full bg-stone-300/90" />
        </div>

        <button
          id="quick-view-close-button"
          type="button"
          onClick={onClose}
          aria-label="Close product preview"
          className="focus-ring absolute top-3 right-3 z-20 flex h-11 w-11 items-center justify-center rounded-full border border-stone-200/80 bg-white/92 text-stone-700 shadow-sm backdrop-blur-sm transition-colors hover:bg-white hover:text-stone-950"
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

        <div className="overflow-y-auto overscroll-contain">
          <div className="relative aspect-square max-h-80 w-full overflow-hidden border-b border-stone-100 bg-stone-100">
            {showImage && product.image_url ? (
              <img
                src={product.image_url}
                alt={product.name}
                referrerPolicy="no-referrer"
                onError={() => setFailedImageUrl(product.image_url)}
                className={`h-full w-full object-cover ${
                  product.in_stock ? '' : 'opacity-70 grayscale-[45%]'
                }`}
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-stone-100 text-stone-500">
                <svg
                  className="h-10 w-10 text-stone-400"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  aria-hidden="true"
                >
                  <path
                    d="M6.5 9h11l-1 10.5a2 2 0 0 1-2 1.8H9.5a2 2 0 0 1-2-1.8L6.5 9Z"
                    strokeLinejoin="round"
                  />
                  <path d="M9.5 9V7a2.5 2.5 0 0 1 5 0v2" strokeLinecap="round" />
                </svg>
                <span className="text-xs font-medium">No photo uploaded</span>
              </div>
            )}
          </div>

          <div className="space-y-3 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold tracking-[0.04em] text-stone-500 uppercase">
                {product.category}
              </span>

              {product.in_stock ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-600/20 bg-emerald-50 px-2.5 py-1 text-xs font-semibold whitespace-nowrap text-emerald-900">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" aria-hidden="true" />
                  In Stock
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-stone-100 px-2.5 py-1 text-xs font-semibold whitespace-nowrap text-stone-700">
                  <span className="h-1.5 w-1.5 rounded-full bg-stone-400" aria-hidden="true" />
                  Out of Stock
                </span>
              )}
            </div>

            <h2
              id="quick-view-product-title"
              className="font-display text-xl leading-snug font-extrabold tracking-[-0.02em] text-stone-950"
            >
              {product.name}
            </h2>

            <p className="font-price text-2xl font-extrabold tracking-[-0.025em] text-stone-950">
              {formatNaira(product.price_ngn)}
            </p>

            <p className="border-t border-stone-100 pt-3 text-xs leading-relaxed text-stone-600">
              {product.in_stock
                ? `Live price from ${vendorName}. Add to your order and confirm delivery in one tap.`
                : `This item is currently marked out of stock by ${vendorName}.`}
            </p>

            <div className="pt-1">
              {!product.in_stock ? (
                <button
                  id="quick-view-out-of-stock"
                  type="button"
                  disabled
                  className="inline-flex min-h-12 w-full cursor-not-allowed items-center justify-center rounded-xl border border-stone-200/80 bg-stone-100 px-4 text-sm font-semibold text-stone-500"
                >
                  Currently Out of Stock
                </button>
              ) : quantity > 0 ? (
                <div className="flex items-center gap-2.5">
                  <QuantityStepper
                    quantity={quantity}
                    productName={product.name}
                    accentColor={accentColor}
                    idPrefix={`quick-view-qty-${product.id}`}
                    onIncrement={() => onIncrement(product.id)}
                    onDecrement={() => onDecrement(product.id)}
                  />
                  <button
                    id="quick-view-done-button"
                    type="button"
                    onClick={onClose}
                    style={{ backgroundColor: safeAccent, color: accentText }}
                    className="focus-ring inline-flex min-h-11 min-w-0 flex-1 items-center justify-center rounded-xl px-3 text-[13px] font-bold whitespace-nowrap shadow-xs ring-1 ring-inset ring-black/8 transition-opacity hover:opacity-95 active:scale-[0.99] sm:px-4 sm:text-sm"
                  >
                    <span className="font-price truncate">
                      Done · {formatNaira(product.price_ngn * quantity)}
                    </span>
                  </button>
                </div>
              ) : (
                <button
                  id="quick-view-add-button"
                  type="button"
                  onClick={() => onAdd(product.id)}
                  style={{ backgroundColor: safeAccent, color: accentText }}
                  className="focus-ring inline-flex min-h-12 w-full items-center justify-center gap-1.5 rounded-xl px-4 text-sm font-bold whitespace-nowrap shadow-xs ring-1 ring-inset ring-black/8 transition-opacity hover:opacity-95 active:scale-[0.99]"
                >
                  <span>Add to Order</span>
                  <span className="font-price opacity-90">
                    · {formatNaira(product.price_ngn)}
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
