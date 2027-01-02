import { randomInt } from 'node:crypto';
import { isPickupZone } from '../../../shared/delivery.js';
import type { CreateOrderResponse, OrderItemSnapshot } from '../../../shared/types.js';
import { supabase } from '../config/supabase.js';
import { HttpError } from '../middleware/errorHandler.js';
import type { CreateOrderBody } from '../schemas/orderSchemas.js';
import { getPublicVendorBySlug } from './storeService.js';
import {
  buildOrderSummaryText,
  buildWhatsAppUrl,
  hasValidWhatsAppNumber,
} from './whatsappBuilder.js';

const MAX_ITEM_QTY = 99;
const MAX_CODE_ATTEMPTS = 5;
const ORDER_CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
export const MAX_ORDER_TOTAL_NGN = 2_000_000_000; // Safely below PostgreSQL int4 max (2,147,483,647)
export const DEFAULT_FALLBACK_DELIVERY_ZONE = 'Standard Delivery';

/**
 * Generates an unambiguous 6-character alphanumeric order code (e.g. `ORD-7K4M9P`,
 * 32^6 > 1.07 billion combinations; 7 chars on retries >= 3) to prevent cross-tenant
 * global `order_code` collisions and 4-digit WhatsApp receipt guessing.
 */
export function generateOrderCode(attempt: number): string {
  const length = attempt < 3 ? 6 : 7;
  let suffix = '';
  for (let i = 0; i < length; i += 1) {
    suffix += ORDER_CODE_ALPHABET[randomInt(0, ORDER_CODE_ALPHABET.length)];
  }
  return `ORD-${suffix}`;
}

function consolidateRequestedItems(
  items: CreateOrderBody['items'],
): Array<{ productId: string; qty: number }> {
  const quantities = new Map<string, number>();

  for (const item of items) {
    const existing = quantities.get(item.productId) ?? 0;
    quantities.set(item.productId, Math.min(MAX_ITEM_QTY, existing + item.qty));
  }

  return Array.from(quantities.entries()).map(([productId, qty]) => ({ productId, qty }));
}

export function resolveOrderDeliveryZone(
  vendorZones: Array<{ label: string; fee: number }>,
  requestedZone: string,
): { label: string; fee: number } {
  if (vendorZones.length === 0) {
    // Never trust arbitrary client zone strings when vendor has no zones configured
    // (prevents spoofing "Pickup" to bypass mandatory delivery address).
    return { label: DEFAULT_FALLBACK_DELIVERY_ZONE, fee: 0 };
  }

  const matchedZone = vendorZones.find((zone) => zone.label === requestedZone);
  if (!matchedZone) {
    throw new HttpError(
      409,
      'Your selected delivery zone was updated by this store. Please pick an updated delivery option and try again.',
      { requestedZone },
      'DELIVERY_ZONE_UNAVAILABLE',
    );
  }

  return {
    label: matchedZone.label,
    fee: Math.max(0, Math.round(matchedZone.fee)),
  };
}

export function assertOrderTotalWithinBounds(subtotal: number, deliveryFee: number): number {
  const total = subtotal + deliveryFee;
  if (
    !Number.isSafeInteger(subtotal) ||
    !Number.isSafeInteger(total) ||
    subtotal < 0 ||
    total < 0 ||
    subtotal > MAX_ORDER_TOTAL_NGN ||
    total > MAX_ORDER_TOTAL_NGN
  ) {
    throw new HttpError(
      400,
      'Order total exceeds the maximum supported amount (₦2,000,000,000). Please split your order or reduce quantities.',
      undefined,
      'ORDER_TOTAL_EXCEEDED',
    );
  }
  return total;
}

export async function createStoreOrder(
  slug: string,
  body: CreateOrderBody,
): Promise<CreateOrderResponse> {
  const vendor = await getPublicVendorBySlug(slug);
  if (!vendor) {
    throw new HttpError(404, 'Store not found', undefined, 'STORE_NOT_FOUND');
  }

  // Validate vendor WhatsApp configuration BEFORE persisting an order so failed
  // handoffs never leave phantom/duplicate pending orders in the database.
  if (!hasValidWhatsAppNumber(vendor.whatsapp_number)) {
    throw new HttpError(
      503,
      'This store is temporarily unable to receive WhatsApp orders. Please contact the seller directly.',
      undefined,
      'VENDOR_WHATSAPP_INVALID',
    );
  }

  const resolvedZone = resolveOrderDeliveryZone(vendor.delivery_zones, body.deliveryZone);
  const deliveryZoneLabel = resolvedZone.label;
  const deliveryFee = resolvedZone.fee;

  const pickup = isPickupZone(deliveryZoneLabel);
  const deliveryAddress = pickup ? '' : body.deliveryAddress.trim();
  if (!pickup && deliveryAddress.length < 5) {
    throw new HttpError(
      400,
      'Please enter your delivery street address and landmark',
      undefined,
      'DELIVERY_ADDRESS_REQUIRED',
    );
  }

  const consolidatedItems = consolidateRequestedItems(body.items);
  const requestedIds = consolidatedItems.map((item) => item.productId);

  const { data: productRows, error: productsError } = await supabase
    .from('products')
    .select('id, name, price_ngn, in_stock')
    .eq('vendor_id', vendor.id)
    .in('id', requestedIds);

  if (productsError) {
    console.error('[orders] Failed to verify cart products:', productsError);
    throw new HttpError(
      500,
      'Unable to verify live stock right now. Please try again in a moment.',
      undefined,
      'ORDER_PRODUCT_LOOKUP_FAILED',
    );
  }

  const productsById = new Map(
    (productRows ?? []).map((row) => [
      String(row.id),
      {
        id: String(row.id),
        name: String(row.name),
        price_ngn: Math.max(0, Math.round(Number(row.price_ngn))),
        in_stock: Boolean(row.in_stock),
      },
    ]),
  );

  const unavailableProductIds: string[] = [];
  const unavailableNames: string[] = [];

  for (const item of consolidatedItems) {
    const product = productsById.get(item.productId);
    if (!product) {
      unavailableProductIds.push(item.productId);
    } else if (!product.in_stock) {
      unavailableProductIds.push(product.id);
      unavailableNames.push(product.name);
    }
  }

  if (unavailableProductIds.length > 0) {
    const message =
      unavailableNames.length > 0
        ? `Some items in your order are now out of stock: ${unavailableNames.join(', ')}. Please review your cart.`
        : 'One or more items in your cart are no longer available. Please review your cart.';

    throw new HttpError(
      409,
      message,
      {
        unavailableProductIds,
        unavailableNames,
      },
      'ITEMS_UNAVAILABLE',
    );
  }

  const itemsSnapshot: OrderItemSnapshot[] = consolidatedItems.map((item) => {
    const product = productsById.get(item.productId)!;
    return {
      productId: product.id,
      name: product.name,
      qty: item.qty,
      unitPrice: product.price_ngn,
    };
  });

  const subtotal = itemsSnapshot.reduce((sum, item) => sum + item.unitPrice * item.qty, 0);
  const total = assertOrderTotalWithinBounds(subtotal, deliveryFee);

  let persistedOrderCode: string | null = null;

  for (let attempt = 0; attempt < MAX_CODE_ATTEMPTS; attempt += 1) {
    const candidateCode = generateOrderCode(attempt);

    const { data: insertedRow, error: insertError } = await supabase
      .from('orders')
      .insert({
        order_code: candidateCode,
        vendor_id: vendor.id,
        customer_name: body.customerName,
        customer_phone: body.customerPhone,
        delivery_zone: deliveryZoneLabel,
        delivery_address: deliveryAddress,
        order_notes: body.orderNotes,
        delivery_fee: deliveryFee,
        subtotal,
        total,
        items: itemsSnapshot,
        status: 'pending',
      })
      .select('order_code')
      .single();

    if (!insertError && insertedRow) {
      persistedOrderCode = String(insertedRow.order_code);
      break;
    }

    if (insertError?.code === '23505') {
      continue;
    }

    console.error('[orders] Failed to save order:', insertError);
    throw new HttpError(
      500,
      'Could not place your order right now. Please try again in a moment.',
      undefined,
      'ORDER_SAVE_FAILED',
    );
  }

  if (!persistedOrderCode) {
    throw new HttpError(
      500,
      'Could not generate a unique order code. Please try again.',
      undefined,
      'ORDER_CODE_COLLISION',
    );
  }

  const formattedSummary = buildOrderSummaryText({
    vendorName: vendor.name,
    orderCode: persistedOrderCode,
    items: itemsSnapshot,
    subtotal,
    deliveryZone: deliveryZoneLabel,
    deliveryFee,
    total,
    customerName: body.customerName,
    customerPhone: body.customerPhone,
    deliveryAddress,
    orderNotes: body.orderNotes,
  });

  const whatsappUrl = buildWhatsAppUrl(vendor.whatsapp_number, formattedSummary);

  return {
    orderCode: persistedOrderCode,
    total,
    whatsappUrl,
    formattedSummary,
  };
}
