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

function getRelativeLuminance(hex6: string): number {
  const r = Number.parseInt(hex6.slice(1, 3), 16);
  const g = Number.parseInt(hex6.slice(3, 5), 16);
  const b = Number.parseInt(hex6.slice(5, 7), 16);

  return (
    0.2126 * toLinearChannel(r) +
    0.7152 * toLinearChannel(g) +
    0.0722 * toLinearChannel(b)
  );
}

function getContrastRatio(lumA: number, lumB: number): number {
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}

const WHITE_LUMINANCE = 1;
const DARK_TEXT_HEX = '#111827';
const DARK_TEXT_LUMINANCE = getRelativeLuminance(DARK_TEXT_HEX);

/**
 * Computes an accessible foreground color (`#ffffff` or `#111827`) for any
 * validated 6-digit hex background by comparing actual WCAG 2.1 contrast
 * ratios (crossing over at relative luminance ~0.20).
 */
export function getContrastTextColor(hexColor: string): '#ffffff' | '#111827' {
  const safeHex = getSafeAccentColor(hexColor);
  const bgLuminance = getRelativeLuminance(safeHex);

  const whiteContrast = getContrastRatio(bgLuminance, WHITE_LUMINANCE);
  const darkContrast = getContrastRatio(bgLuminance, DARK_TEXT_LUMINANCE);

  return darkContrast >= whiteContrast ? DARK_TEXT_HEX : '#ffffff';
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
