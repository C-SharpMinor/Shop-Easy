export const DEFAULT_ACCENT_COLOR = '#111827';

const HEX_6_REGEX = /^#[0-9a-f]{6}$/i;
const HEX_3_REGEX = /^#[0-9a-f]{3}$/i;

/**
 * Normalizes a vendor hex color to a valid 6-digit `#rrggbb` string,
 * falling back to ShopEasy's default charcoal accent.
 */
export function getSafeAccentColor(color?: string | null): string {
  const trimmed = color?.trim();
  if (!trimmed) {
    return DEFAULT_ACCENT_COLOR;
  }

  if (HEX_6_REGEX.test(trimmed)) {
    return trimmed.toLowerCase();
  }

  if (HEX_3_REGEX.test(trimmed)) {
    const [, r, g, b] = trimmed;
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
  }

  return DEFAULT_ACCENT_COLOR;
}

function toLinearChannel(channel255: number): number {
  const normalized = channel255 / 255;
  return normalized <= 0.03928
    ? normalized / 12.92
    : ((normalized + 0.055) / 1.055) ** 2.4;
}

/**
 * Computes an accessible foreground color (`#ffffff` or `#111827`) for any
 * validated 6-digit hex background using WCAG relative luminance.
 */
export function getContrastTextColor(hexColor: string): '#ffffff' | '#111827' {
  const safeHex = getSafeAccentColor(hexColor);
  const r = Number.parseInt(safeHex.slice(1, 3), 16);
  const g = Number.parseInt(safeHex.slice(3, 5), 16);
  const b = Number.parseInt(safeHex.slice(5, 7), 16);

  const luminance =
    0.2126 * toLinearChannel(r) +
    0.7152 * toLinearChannel(g) +
    0.0722 * toLinearChannel(b);

  return luminance > 0.36 ? '#111827' : '#ffffff';
}

/**
 * Extracts up to two clean initials from a store name for logo fallbacks.
 */
export function getStoreInitials(storeName: string): string {
  const words = storeName
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (words.length === 0) {
    return 'SE';
  }
  if (words.length === 1) {
    return words[0].slice(0, 2).toUpperCase();
  }
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}
