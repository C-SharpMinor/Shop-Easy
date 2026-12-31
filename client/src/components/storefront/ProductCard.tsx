import { formatNaira } from '@shared/formatNaira';
import type { Product } from '@shared/types';
import { useState } from 'react';
import { QuantityStepper } from './QuantityStepper';

interface ProductCardProps {
  product: Product;
  quantity: number;
  accentColor: string;
  onSelect: (product: Product) => void;
  onAdd: (productId: string) => void;
  onIncrement: (productId: string) => void;
  onDecrement: (productId: string) => void;
}

export function ProductCard({
  product,
  quantity,
  accentColor,
  onSelect,
  onAdd,
  onIncrement,
  onDecrement,
}: ProductCardProps) {
  const [failedImageUrl, setFailedImageUrl] = useState<string | null>(null);
  const showImage = Boolean(product.image_url) && failedImageUrl !== product.image_url;

  return (
    <article
      className={`group flex h-full flex-col overflow-hidden rounded-2xl border transition-all duration-150 ${
        product.in_stock
          ? 'border-stone-200/90 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04)] hover:border-stone-300 hover:shadow-sm'
          : 'border-stone-200/70 bg-stone-50/80'
      }`}
    >
      <button
        id={`product-card-${product.id}`}
        type="button"
        onClick={() => onSelect(product)}
        className="flex flex-1 flex-col text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-stone-900 focus-visible:ring-inset"
      >
        <div className="relative aspect-square w-full overflow-hidden bg-stone-100">
          {showImage && product.image_url ? (
            <img
              src={product.image_url}
              alt={product.name}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => setFailedImageUrl(product.image_url)}
              className={`h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03] ${
                product.in_stock ? '' : 'opacity-65 grayscale-[45%]'
              }`}
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 bg-stone-100 px-3 text-center text-stone-400">
              <svg
                className="h-7 w-7"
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
              <span className="max-w-full truncate text-[11px] font-medium text-stone-400">
                {product.category}
              </span>
            </div>
          )}

          {!product.in_stock ? (
            <span className="absolute top-2.5 left-2.5 rounded-full bg-stone-900/85 px-2.5 py-1 text-[11px] font-semibold tracking-wide text-white backdrop-blur-xs">
              Out of Stock
            </span>
          ) : quantity > 0 ? (
            <span className="font-price absolute top-2.5 right-2.5 rounded-full bg-stone-900/85 px-2 py-0.5 text-[11px] font-bold text-white backdrop-blur-xs">
              {quantity} in bag
            </span>
          ) : null}
        </div>

        <div className="flex flex-1 flex-col justify-between p-3 pb-2.5">
          <div>
            <p className="truncate text-[11px] font-medium text-stone-500">{product.category}</p>
            <h2
              className={`font-display mt-0.5 line-clamp-2 text-[0.92rem] leading-snug font-bold tracking-tight ${
                product.in_stock ? 'text-stone-900' : 'text-stone-500'
              }`}
            >
              {product.name}
            </h2>
          </div>

          <p
            className={`font-price mt-2 text-[0.98rem] font-extrabold tracking-tight ${
              product.in_stock ? 'text-stone-950' : 'text-stone-500'
            }`}
          >
            {formatNaira(product.price_ngn)}
          </p>
        </div>
      </button>

      <div className="px-2.5 pb-2.5">
        {!product.in_stock ? (
          <button
            type="button"
            disabled
            className="flex h-11 w-full cursor-not-allowed items-center justify-center rounded-xl border border-stone-200/80 bg-stone-100 text-xs font-semibold text-stone-400"
          >
            Out of Stock
          </button>
        ) : quantity > 0 ? (
          <QuantityStepper
            quantity={quantity}
            productName={product.name}
            accentColor={accentColor}
            size="compact"
            idPrefix={`card-qty-${product.id}`}
            onIncrement={() => onIncrement(product.id)}
            onDecrement={() => onDecrement(product.id)}
          />
        ) : (
          <button
            id={`card-add-${product.id}`}
            type="button"
            onClick={() => onAdd(product.id)}
            className="flex h-11 w-full items-center justify-center gap-1 rounded-xl border border-stone-200 bg-stone-50 text-sm font-semibold text-stone-900 transition-colors hover:border-stone-300 hover:bg-stone-100 active:scale-[0.98]"
          >
            <svg
              className="h-4 w-4"
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              aria-hidden="true"
            >
              <path d="M10 5v10M5 10h10" strokeLinecap="round" />
            </svg>
            <span>Add</span>
          </button>
        )}
      </div>
    </article>
  );
}
