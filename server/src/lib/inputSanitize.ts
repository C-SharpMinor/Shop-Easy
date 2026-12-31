const SINGLE_LINE_CONTROL_REGEX = /[\u0000-\u001f\u007f]+/g;
const MULTI_LINE_CONTROL_REGEX = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]+/g;

/**
 * Collapses newlines, tabs, and non-printable ASCII control characters into
 * single spaces so single-line fields (customer names, phones, addresses, zones)
 * cannot inject fake lines into plain-text WhatsApp invoices.
 */
export function sanitizeSingleLineText(value: string): string {
  return value.replace(SINGLE_LINE_CONTROL_REGEX, ' ').replace(/\s+/g, ' ').trim();
}

/**
 * Normalizes line endings and strips non-printable control characters while
 * preserving intentional line breaks in multi-line text (e.g. order notes).
 */
export function sanitizeMultiLineText(value: string): string {
  return value
    .replace(/\r\n?/g, '\n')
    .replace(MULTI_LINE_CONTROL_REGEX, '')
    .trim();
}

/**
 * Validates external product/logo image URLs:
 * requires `https://` everywhere, allowing `http://localhost` / `http://127.0.0.1`
 * only for local development.
 */
export function isAllowedExternalImageUrl(value: string): boolean {
  if (!value || value.length > 2048) {
    return false;
  }

  try {
    const parsed = new URL(value);
    if (parsed.protocol === 'https:') {
      return true;
    }
    if (
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}
