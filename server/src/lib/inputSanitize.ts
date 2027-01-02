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

const PRIVATE_OR_LOOPBACK_HOST_REGEX =
  /^(?:localhost|.*\.localhost|.*\.local|.*\.internal|0\.0\.0\.0|127(?:\.\d{1,3}){3}|10(?:\.\d{1,3}){3}|192\.168(?:\.\d{1,3}){2}|169\.254(?:\.\d{1,3}){2}|172\.(?:1[6-9]|2\d|3[01])(?:\.\d{1,3}){2}|\[?::1\]?|\[?fe80:.*|\[?fc00:.*|\[?fd00:.*)$/i;

export interface ExternalImageUrlOptions {
  allowLocalDevHttp?: boolean;
}

/**
 * Validates external product/logo image URLs:
 * - Requires `https://` and blocks loopback/private/link-local hosts in production.
 * - Allows `http://localhost` / `http://127.0.0.1` ONLY outside production (`allowLocalDevHttp`).
 */
export function isAllowedExternalImageUrl(
  value: string,
  options?: ExternalImageUrlOptions,
): boolean {
  if (!value || value.length > 2048) {
    return false;
  }

  const allowLocalDevHttp =
    options?.allowLocalDevHttp ?? process.env.NODE_ENV !== 'production';

  try {
    const parsed = new URL(value);
    const hostname = parsed.hostname.trim().toLowerCase();

    if (
      allowLocalDevHttp &&
      parsed.protocol === 'http:' &&
      (hostname === 'localhost' || hostname === '127.0.0.1')
    ) {
      return true;
    }

    if (parsed.protocol !== 'https:') {
      return false;
    }

    if (PRIVATE_OR_LOOPBACK_HOST_REGEX.test(hostname)) {
      return false;
    }

    return true;
  } catch {
    return false;
  }
}
