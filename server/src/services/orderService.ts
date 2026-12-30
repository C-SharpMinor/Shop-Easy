import { randomInt } from 'node:crypto';
import { isPickupZone } from '../../../shared/delivery.js';
import type { CreateOrderResponse, OrderItemSnapshot } from '../../../shared/types.js';
import { supabase } from '../config/supabase.js';
import { HttpError } from '../middleware/errorHandler.js';
import type { CreateOrderBody } from '../schemas/orderSchemas.js';
import { getPublicVendorBySlug } from './storeService.js';
import { buildOrderSummaryText, buildWhatsAppUrl } from './whatsappBuilder.js';

const MAX_ITEM_QTY = 99;
const MAX_CODE_ATTEMPTS = 5;

function generateOrderCode(attempt: number): string {
  if (attempt < 3) {
    return `ORD-${randomInt(1000, 10000)}`;
  }
  return `ORD-${randomInt(10000, 100000)}`;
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

export async function createStoreOrder(
  slug: string,
  body: CreateOrderBody,
): Promise<CreateOrderResponse> {
  const vendor = await getPublicVendorBySlug(slug);
  if (!vendor) {
    throw new HttpError(404, 'Store not found');
  }

  let deliveryZoneLabel = body.deliveryZone;
  let deliveryFee = 0;

  if (vendor.delivery_zones.length > 0) {
    const matchedZone = vendor.delivery_zones.find((zone) => zone.label === body.deliveryZone);
    if (!matchedZone) {
      throw new HttpError(400, 'Selected delivery zone is not available for this store');
    }
    deliveryZoneLabel = matchedZone.label;
    deliveryFee = Math.max(0, Math.round(matchedZone.fee));
  }

  const pickup = isPickupZone(deliveryZoneLabel);
  const deliveryAddress = pickup ? '' : body.deliveryAddress.trim();
  if (!pickup && deliveryAddress.length < 5) {
    throw new HttpError(400, 'Please enter your delivery street address and landmark');
  }

  const consolidatedItems = consolidateRequestedItems(body.items);
  const requestedIds = consolidatedItems.map((item) => item.productId);

  const { data: productRows, error: productsError } = await supabase
    .from('products')
    .select('id, name, price_ngn, in_stock')
    .eq('vendor_id', vendor.id)
    .in('id', requestedIds);

  if (productsError) {
    throw new HttpError(500, `Failed to verify cart products: ${productsError.message}`);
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

    throw new HttpError(409, message, {
      unavailableProductIds,
      unavailableNames,
    });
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
  const total = subtotal + deliveryFee;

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

    throw new HttpError(500, `Failed to save order: ${insertError?.message ?? 'Unknown error'}`);
  }

  if (!persistedOrderCode) {
    throw new HttpError(500, 'Could not generate a unique order code. Please try again.');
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
