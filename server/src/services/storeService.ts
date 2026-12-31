import type { DeliveryZone, Product, StoreResponse, VendorPublic } from '../../../shared/types.js';
import { supabase } from '../config/supabase.js';
import { HttpError } from '../middleware/errorHandler.js';

export const PUBLIC_VENDOR_COLUMNS =
  'id, slug, name, whatsapp_number, accent_color, logo_url, delivery_zones, bank_details, order_notes_placeholder, created_at';

function normalizeDeliveryZones(raw: unknown): DeliveryZone[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  return raw
    .filter(
      (zone): zone is { label: string; fee: number } =>
        typeof zone === 'object' &&
        zone !== null &&
        typeof (zone as Record<string, unknown>).label === 'string' &&
        typeof (zone as Record<string, unknown>).fee === 'number',
    )
    .map((zone) => ({
      label: zone.label,
      fee: Math.max(0, Math.round(zone.fee)),
    }));
}

export function mapVendorRowToPublic(vendorRow: Record<string, unknown>): VendorPublic {
  return {
    id: String(vendorRow.id),
    slug: String(vendorRow.slug),
    name: String(vendorRow.name),
    whatsapp_number: String(vendorRow.whatsapp_number ?? ''),
    accent_color:
      typeof vendorRow.accent_color === 'string' && vendorRow.accent_color.trim()
        ? vendorRow.accent_color
        : '#111827',
    logo_url: typeof vendorRow.logo_url === 'string' ? vendorRow.logo_url : null,
    delivery_zones: normalizeDeliveryZones(vendorRow.delivery_zones),
    bank_details: typeof vendorRow.bank_details === 'string' ? vendorRow.bank_details : '',
    order_notes_placeholder:
      typeof vendorRow.order_notes_placeholder === 'string' &&
      vendorRow.order_notes_placeholder.trim()
        ? vendorRow.order_notes_placeholder
        : 'Add any delivery instructions or notes',
    created_at: String(vendorRow.created_at ?? ''),
  };
}

export async function getPublicVendorBySlug(slug: string): Promise<VendorPublic | null> {
  const normalizedSlug = slug.trim().toLowerCase();

  const { data: vendorRow, error: vendorError } = await supabase
    .from('vendors')
    .select(PUBLIC_VENDOR_COLUMNS)
    .eq('slug', normalizedSlug)
    .maybeSingle();

  if (vendorError) {
    console.error('[store] Failed to load vendor:', vendorError);
    throw new HttpError(
      500,
      'Unable to load this storefront right now. Please try again in a moment.',
      undefined,
      'STORE_LOAD_FAILED',
    );
  }

  if (!vendorRow) {
    return null;
  }

  return mapVendorRowToPublic(vendorRow as Record<string, unknown>);
}

export async function getPublicStoreBySlug(slug: string): Promise<StoreResponse | null> {
  const vendor = await getPublicVendorBySlug(slug);
  if (!vendor) {
    return null;
  }

  const { data: productRows, error: productsError } = await supabase
    .from('products')
    .select('id, vendor_id, name, category, price_ngn, image_url, in_stock, sort_order, created_at')
    .eq('vendor_id', vendor.id)
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: true });

  if (productsError) {
    console.error('[store] Failed to load products:', productsError);
    throw new HttpError(
      500,
      'Unable to load products right now. Please try again in a moment.',
      undefined,
      'PRODUCTS_LOAD_FAILED',
    );
  }

  const products: Product[] = (productRows ?? []).map((row) => ({
    id: row.id,
    vendor_id: row.vendor_id,
    name: row.name,
    category: row.category,
    price_ngn: Math.round(Number(row.price_ngn)),
    image_url: row.image_url ?? null,
    in_stock: Boolean(row.in_stock),
    sort_order: Number(row.sort_order ?? 0),
    created_at: row.created_at,
  }));

  return { vendor, products };
}
