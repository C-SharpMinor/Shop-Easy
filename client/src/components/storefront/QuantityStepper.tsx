import { CART_MAX_QTY } from '../../lib/cartStorage';
import { getContrastTextColor, getSafeAccentColor } from '../../lib/theme';

interface QuantityStepperProps {
  quantity: number;
  productName: string;
  onIncrement: () => void;
  onDecrement: () => void;
  accentColor?: string;
  size?: 'compact' | 'default';
  idPrefix?: string;
}

export function QuantityStepper({
  quantity,
  productName,
  onIncrement,
  onDecrement,
  accentColor,
  size = 'default',
  idPrefix,
}: QuantityStepperProps) {
  const safeAccent = getSafeAccentColor(accentColor);
  const accentText = getContrastTextColor(safeAccent);
  const isAtMax = quantity >= CART_MAX_QTY;

  const buttonDimension = 'h-11 w-11';
  const containerWidth = size === 'compact' ? 'w-full' : 'w-32';

  return (
    <div
      className={`inline-flex items-center justify-between overflow-hidden rounded-xl border border-stone-200/95 bg-stone-50 shadow-[0_1px_2px_rgb(12_10_9/0.025)] ${containerWidth}`}
      aria-label={`Quantity for ${productName}`}
    >
      <button
        id={idPrefix ? `${idPrefix}-decrement` : undefined}
        type="button"
        onClick={onDecrement}
        aria-label={
          quantity <= 1
            ? `Remove ${productName} from order`
            : `Decrease quantity of ${productName}`
        }
        className={`flex ${buttonDimension} shrink-0 items-center justify-center border-r border-stone-200/80 text-stone-700 transition-colors hover:bg-stone-200/70 hover:text-stone-950 focus:outline-none focus-visible:bg-stone-200/80 active:bg-stone-200`}
      >
        {quantity <= 1 ? (
          <svg
            className="h-4 w-4"
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            aria-hidden="true"
          >
            <path d="M4.5 6h11M8 6V4.75A.75.75 0 0 1 8.75 4h2.5a.75.75 0 0 1 .75.75V6" strokeLinecap="round" />
            <path d="M6.25 6.5 7 15.25a1 1 0 0 0 1 .9h4a1 1 0 0 0 1-.9l.75-8.75" strokeLinejoin="round" />
          </svg>
        ) : (
          <svg
            className="h-4 w-4"
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            aria-hidden="true"
          >
            <path d="M5 10h10" strokeLinecap="round" />
          </svg>
        )}
      </button>

      <span
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="font-price min-w-6 flex-1 text-center text-sm font-bold text-stone-950 select-none"
      >
        {quantity}
        <span className="sr-only"> in order</span>
      </span>

      <button
        id={idPrefix ? `${idPrefix}-increment` : undefined}
        type="button"
        onClick={onIncrement}
        disabled={isAtMax}
        aria-label={`Increase quantity of ${productName}`}
        style={!isAtMax ? { backgroundColor: safeAccent, color: accentText } : undefined}
        className={`flex ${buttonDimension} shrink-0 items-center justify-center transition-opacity focus:outline-none focus-visible:opacity-90 active:opacity-85 ${
          isAtMax
            ? 'cursor-not-allowed bg-stone-200 text-stone-500'
            : 'ring-1 ring-inset ring-black/8 hover:opacity-95'
        }`}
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
      </button>
    </div>
  );
}
