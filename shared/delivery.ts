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

const NIGERIAN_LOCAL_10_DIGIT_PATTERN = /^[789][01]\d{8}$/;
const NIGERIAN_TRUNK_ZERO_14_DIGIT_PATTERN = /^2340([789][01]\d{8})$/;

/**
 * Normalizes a phone number into digits suitable for `https://wa.me/<digits>`.
 * Handles Nigerian mobile formats entered at checkout:
 * - 11-digit local (`08031234567` -> `2348031234567`)
 * - 10-digit local omitting leading zero (`8031234567` -> `2348031234567`)
 * - 14-digit international with trunk zero (`+234 0803 123 4567` -> `2348031234567`)
 */
export function normalizeWhatsAppDigits(rawPhone: string): string {
  const digits = sanitizePhoneDigits(rawPhone);
  if (digits.length === 11 && digits.startsWith('0')) {
    return `234${digits.slice(1)}`;
  }
  if (NIGERIAN_LOCAL_10_DIGIT_PATTERN.test(digits)) {
    return `234${digits}`;
  }
  const trunkZeroMatch = NIGERIAN_TRUNK_ZERO_14_DIGIT_PATTERN.exec(digits);
  if (trunkZeroMatch) {
    return `234${trunkZeroMatch[1]}`;
  }
  return digits;
}

/**
 * Builds a `tel:` URI for 1-tap mobile dialing from raw buyer phone input.
 */
export function buildPhoneCallHref(rawPhone: string): string | null {
  const normalized = normalizeWhatsAppDigits(rawPhone);
  if (normalized.length < 7) {
    return null;
  }
  if (normalized.startsWith('234') || rawPhone.trim().startsWith('+')) {
    return `tel:+${normalized}`;
  }
  return `tel:${normalized}`;
}
