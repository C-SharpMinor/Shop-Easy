import { formatNaira } from '@shared/formatNaira';
import { getContrastTextColor, getSafeAccentColor } from '../../lib/theme';

interface StickyCartBarProps {
  itemCount: number;
  subtotal: number;
  accentColor: string;
  onReviewOrder: () => void;
}

export function StickyCartBar({
  itemCount,
  subtotal,
  accentColor,
  onReviewOrder,
}: StickyCartBarProps) {
  if (itemCount <= 0) {
    return null;
  }

  const safeAccent = getSafeAccentColor(accentColor);
  const accentText = getContrastTextColor(safeAccent);

  return (
    <div
      role="region"
      aria-label="Order summary bar"
      className="animate-sheet-up fixed inset-x-0 bottom-0 z-30 border-t border-stone-200/90 bg-white/95 shadow-(--shadow-bar) backdrop-blur-md"
    >
      <div className="mx-auto flex max-w-2xl items-center justify-between gap-3 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className="min-w-0">
          <p className="font-price text-xs font-medium text-stone-600">
            {itemCount} {itemCount === 1 ? 'item' : 'items'} in order
          </p>
          <p className="font-price truncate text-lg leading-tight font-extrabold tracking-[-0.02em] text-stone-950">
            {formatNaira(subtotal)}
          </p>
        </div>

        <button
          id="sticky-cart-review-button"
          type="button"
          onClick={onReviewOrder}
          style={{ backgroundColor: safeAccent, color: accentText }}
          className="focus-ring inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-xl px-5 text-sm font-bold shadow-xs ring-1 ring-inset ring-black/8 transition-opacity hover:opacity-95 active:scale-[0.985]"
        >
          <span>Review Order</span>
          <svg
            className="h-4 w-4"
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            aria-hidden="true"
          >
            <path d="M7.5 5 12.5 10l-5 5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>
    </div>
  );
}
