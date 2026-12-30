import { formatNaira } from '@shared/formatNaira';
import type { Product } from '@shared/types';
import { useEffect, useState } from 'react';

interface ProductQuickViewSheetProps {
  product: Product | null;
  vendorName: string;
  onClose: () => void;
}

export function ProductQuickViewSheet({
  product,
  vendorName,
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

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-view-product-title"
      className="fixed inset-0 z-40 flex items-end justify-center sm:items-center sm:p-4"
    >
      <div
        onClick={onClose}
        className="animate-fade-in fixed inset-0 bg-stone-950/45 backdrop-blur-[2px]"
        aria-hidden="true"
      />

      <div className="animate-sheet-up relative z-10 flex max-h-[90dvh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl">
        <div className="flex items-center justify-center pt-2.5 pb-1 sm:hidden" aria-hidden="true">
          <span className="h-1 w-10 rounded-full bg-stone-200" />
        </div>

        <button
          id="quick-view-close-button"
          type="button"
          onClick={onClose}
          aria-label="Close product preview"
          className="absolute top-3 right-3 z-20 flex h-11 w-11 items-center justify-center rounded-full bg-white/90 text-stone-700 shadow-sm backdrop-blur-xs transition-colors hover:bg-white hover:text-stone-950"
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

        <div className="overflow-y-auto">
          <div className="relative aspect-square max-h-80 w-full overflow-hidden bg-stone-100">
            {showImage && product.image_url ? (
              <img
                src={product.image_url}
                alt={product.name}
                onError={() => setFailedImageUrl(product.image_url)}
                className={`h-full w-full object-cover ${
                  product.in_stock ? '' : 'opacity-70 grayscale-[45%]'
                }`}
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-stone-100 text-stone-400">
                <svg
                  className="h-10 w-10"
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

          <div className="space-y-3 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold tracking-wide text-stone-500 uppercase">
                {product.category}
              </span>

              {product.in_stock ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" aria-hidden="true" />
                  In Stock
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-stone-200/80 px-2.5 py-1 text-xs font-semibold text-stone-700">
                  <span className="h-1.5 w-1.5 rounded-full bg-stone-500" aria-hidden="true" />
                  Out of Stock
                </span>
              )}
            </div>

            <h2
              id="quick-view-product-title"
              className="font-display text-xl leading-snug font-extrabold tracking-tight text-stone-950"
            >
              {product.name}
            </h2>

            <p className="font-price text-2xl font-extrabold tracking-tight text-stone-950">
              {formatNaira(product.price_ngn)}
            </p>

            <p className="border-t border-stone-100 pt-3 text-xs leading-relaxed text-stone-500">
              {product.in_stock
                ? `Live price from ${vendorName}. Cart & WhatsApp checkout are coming in the next slice.`
                : `This item is currently marked out of stock by ${vendorName}.`}
            </p>

            <div className="pt-1">
              <button
                id="quick-view-done-button"
                type="button"
                onClick={onClose}
                className="inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-stone-900 px-4 text-sm font-semibold text-white transition-colors hover:bg-stone-800 active:scale-[0.99]"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
