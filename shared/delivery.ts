const PICKUP_PATTERN = /\bpick[\s-]?up\b/i;

/**
 * Detects whether a delivery zone label represents customer pickup
 * (where a delivery street address is not required).
 */
export function isPickupZone(zoneLabel: string): boolean {
  return PICKUP_PATTERN.test(zoneLabel.trim());
}

/**
 * Strips all non-digit characters from a phone number string.
 */
export function sanitizePhoneDigits(phone: string): string {
  return phone.replace(/\D/g, '');
}

/**
 * Normalizes a phone number into digits suitable for `https://wa.me/<digits>`.
 * Converts 11-digit local Nigerian numbers starting with `0` (e.g. `0803...`)
 * to international `234...` format without a leading `+`.
 */
export function normalizeWhatsAppDigits(rawPhone: string): string {
  const digits = sanitizePhoneDigits(rawPhone);
  if (digits.length === 11 && digits.startsWith('0')) {
    return `234${digits.slice(1)}`;
  }
  return digits;
}
