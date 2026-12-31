const nairaNumberFormatter = new Intl.NumberFormat('en-NG', {
  maximumFractionDigits: 0,
});

/**
 * Formats a whole Nigerian Naira amount cleanly as e.g. "₦12,500".
 */
export function formatNaira(amount: number): string {
  const safeWhole = Number.isFinite(amount) ? Math.round(amount) : 0;
  if (safeWhole < 0) {
    return `-₦${nairaNumberFormatter.format(Math.abs(safeWhole))}`;
  }
  return `₦${nairaNumberFormatter.format(safeWhole)}`;
}
