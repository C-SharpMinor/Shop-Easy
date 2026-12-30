import type { Product } from '@shared/types';

export const CART_MAX_QTY = 99;
export const BUYER_PROFILE_STORAGE_KEY = 'shopeasy_buyer_profile';

export interface StoredCartItem {
  productId: string;
  qty: number;
}

export interface StoredBuyerProfile {
  customerName: string;
  customerPhone: string;
  deliveryAddress: string;
}

export interface CartReconciliationResult {
  validItems: StoredCartItem[];
  removedCount: number;
}

export function getCartStorageKey(slug: string): string {
  return `shopeasy_cart_${slug.trim().toLowerCase()}`;
}

export function clampCartQty(qty: number): number {
  if (!Number.isFinite(qty)) {
    return 1;
  }
  return Math.min(CART_MAX_QTY, Math.max(1, Math.round(qty)));
}

function getStorage(): Storage | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return null;
    }
    return window.localStorage;
  } catch {
    return null;
  }
}

export function parseStoredCart(raw: string | null): StoredCartItem[] {
  if (!raw) {
    return [];
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }

    const deduped = new Map<string, number>();

    for (const entry of parsed) {
      if (typeof entry !== 'object' || entry === null) {
        continue;
      }

      const record = entry as Record<string, unknown>;
      const productId = typeof record.productId === 'string' ? record.productId.trim() : '';
      const qty = typeof record.qty === 'number' ? record.qty : Number.NaN;

      if (!productId || !Number.isFinite(qty) || qty < 1) {
        continue;
      }

      const existing = deduped.get(productId) ?? 0;
      deduped.set(productId, clampCartQty(existing + Math.round(qty)));
    }

    return Array.from(deduped.entries()).map(([productId, qty]) => ({ productId, qty }));
  } catch {
    return [];
  }
}

export function loadSlugCart(slug: string): StoredCartItem[] {
  const storage = getStorage();
  if (!storage || !slug.trim()) {
    return [];
  }

  try {
    return parseStoredCart(storage.getItem(getCartStorageKey(slug)));
  } catch {
    return [];
  }
}

export function saveSlugCart(slug: string, items: StoredCartItem[]): void {
  const storage = getStorage();
  if (!storage || !slug.trim()) {
    return;
  }

  const key = getCartStorageKey(slug);
  try {
    if (items.length === 0) {
      storage.removeItem(key);
      return;
    }
    const sanitized = items
      .filter((item) => item.productId.trim().length > 0 && item.qty >= 1)
      .map((item) => ({
        productId: item.productId.trim(),
        qty: clampCartQty(item.qty),
      }));

    if (sanitized.length === 0) {
      storage.removeItem(key);
      return;
    }
    storage.setItem(key, JSON.stringify(sanitized));
  } catch {
    // Ignore storage quota / private-mode restrictions gracefully
  }
}

/**
 * Reconciles saved cart IDs against live server products, dropping items
 * that were deleted or marked out of stock.
 */
export function reconcileCartWithProducts(
  stored: StoredCartItem[],
  products: Product[],
): CartReconciliationResult {
  const availableIds = new Set(
    products.filter((product) => product.in_stock).map((product) => product.id),
  );

  const validItems: StoredCartItem[] = [];
  let removedCount = 0;

  for (const item of stored) {
    if (availableIds.has(item.productId)) {
      validItems.push({
        productId: item.productId,
        qty: clampCartQty(item.qty),
      });
    } else {
      removedCount += 1;
    }
  }

  return { validItems, removedCount };
}

export function upsertCartItem(
  items: StoredCartItem[],
  productId: string,
  nextQty: number,
): StoredCartItem[] {
  if (nextQty <= 0) {
    return items.filter((item) => item.productId !== productId);
  }

  const clamped = clampCartQty(nextQty);
  const exists = items.some((item) => item.productId === productId);

  if (!exists) {
    return [...items, { productId, qty: clamped }];
  }

  return items.map((item) =>
    item.productId === productId ? { ...item, qty: clamped } : item,
  );
}

const EMPTY_BUYER_PROFILE: StoredBuyerProfile = {
  customerName: '',
  customerPhone: '',
  deliveryAddress: '',
};

export function loadBuyerProfile(): StoredBuyerProfile {
  const storage = getStorage();
  if (!storage) {
    return { ...EMPTY_BUYER_PROFILE };
  }

  try {
    const raw = storage.getItem(BUYER_PROFILE_STORAGE_KEY);
    if (!raw) {
      return { ...EMPTY_BUYER_PROFILE };
    }
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) {
      return { ...EMPTY_BUYER_PROFILE };
    }
    const record = parsed as Record<string, unknown>;
    return {
      customerName: typeof record.customerName === 'string' ? record.customerName : '',
      customerPhone: typeof record.customerPhone === 'string' ? record.customerPhone : '',
      deliveryAddress: typeof record.deliveryAddress === 'string' ? record.deliveryAddress : '',
    };
  } catch {
    return { ...EMPTY_BUYER_PROFILE };
  }
}

export function saveBuyerProfile(profile: StoredBuyerProfile): void {
  const storage = getStorage();
  if (!storage) {
    return;
  }

  try {
    storage.setItem(
      BUYER_PROFILE_STORAGE_KEY,
      JSON.stringify({
        customerName: profile.customerName,
        customerPhone: profile.customerPhone,
        deliveryAddress: profile.deliveryAddress,
      }),
    );
  } catch {
    // Ignore storage write errors in restricted webviews
  }
}
