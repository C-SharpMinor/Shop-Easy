export interface StoredOrderConfirmation {
  slug: string;
  vendorName: string;
  accentColor: string;
  bankDetails: string;
  orderCode: string;
  total: number;
  whatsappUrl: string;
  formattedSummary: string;
}

export function getOrderConfirmationKey(slug: string): string {
  return `shopeasy_last_order_${slug.trim().toLowerCase()}`;
}

export function getRedirectAttemptKey(orderCode: string): string {
  return `shopeasy_wa_redirected_${orderCode.trim().toUpperCase()}`;
}

function getSessionStorage(): Storage | null {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) {
      return null;
    }
    return window.sessionStorage;
  } catch {
    return null;
  }
}

export function isStoredOrderConfirmation(value: unknown): value is StoredOrderConfirmation {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const record = value as Record<string, unknown>;
  return (
    typeof record.slug === 'string' &&
    typeof record.vendorName === 'string' &&
    typeof record.accentColor === 'string' &&
    typeof record.bankDetails === 'string' &&
    typeof record.orderCode === 'string' &&
    record.orderCode.length > 0 &&
    typeof record.total === 'number' &&
    Number.isFinite(record.total) &&
    typeof record.whatsappUrl === 'string' &&
    record.whatsappUrl.startsWith('https://wa.me/') &&
    typeof record.formattedSummary === 'string'
  );
}

export function saveLastOrderConfirmation(confirmation: StoredOrderConfirmation): void {
  const storage = getSessionStorage();
  if (!storage || !confirmation.slug.trim()) {
    return;
  }
  try {
    storage.setItem(getOrderConfirmationKey(confirmation.slug), JSON.stringify(confirmation));
  } catch {
    // Ignore storage failures in restricted in-app browsers
  }
}

export function loadLastOrderConfirmation(slug: string): StoredOrderConfirmation | null {
  const storage = getSessionStorage();
  if (!storage || !slug.trim()) {
    return null;
  }
  try {
    const raw = storage.getItem(getOrderConfirmationKey(slug));
    if (!raw) {
      return null;
    }
    const parsed: unknown = JSON.parse(raw);
    return isStoredOrderConfirmation(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function hasAttemptedAutoRedirect(orderCode: string): boolean {
  const storage = getSessionStorage();
  if (!storage || !orderCode.trim()) {
    return false;
  }
  try {
    return storage.getItem(getRedirectAttemptKey(orderCode)) === '1';
  } catch {
    return false;
  }
}

export function markAutoRedirectAttempted(orderCode: string): void {
  const storage = getSessionStorage();
  if (!storage || !orderCode.trim()) {
    return;
  }
  try {
    storage.setItem(getRedirectAttemptKey(orderCode), '1');
  } catch {
    // Ignore storage write restrictions
  }
}
