import type { Product } from '../../../shared/types.js';
import { supabase } from '../config/supabase.js';
import { HttpError } from '../middleware/errorHandler.js';
import type { CreateProductBody, UpdateProductBody } from '../schemas/productSchemas.js';
import { removeVendorOwnedImage } from './storageService.js';

const PRODUCT_COLUMNS =
  'id, vendor_id, name, category, price_ngn, image_url, in_stock, sort_order, created_at';

function mapProductRow(row: Record<string, unknown>): Product {
  return {
    id: String(row.id),
    vendor_id: String(row.vendor_id),
    name: String(row.name),
    category: String(row.category),
    price_ngn: Math.max(0, Math.round(Number(row.price_ngn))),
    image_url: typeof row.image_url === 'string' ? row.image_url : null,
    in_stock: Boolean(row.in_stock),
    sort_order: Number(row.sort_order ?? 0),
    created_at: String(row.created_at ?? ''),
  };
}

export async function listVendorProducts(vendorId: string): Promise<Product[]> {
  const { data, error } = await supabase
    .from('products')
    .select(PRODUCT_COLUMNS)
    .eq('vendor_id', vendorId)
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: true });

  if (error) {
    throw new HttpError(500, `Failed to load products: ${error.message}`);
  }

  return (data ?? []).map((row) => mapProductRow(row as Record<string, unknown>));
}

export async function createVendorProduct(
  vendorId: string,
  body: CreateProductBody,
): Promise<Product> {
  const { data, error } = await supabase
    .from('products')
    .insert({
      vendor_id: vendorId,
      name: body.name,
      category: body.category,
      price_ngn: body.price_ngn,
      image_url: body.image_url,
      in_stock: body.in_stock,
      sort_order: body.sort_order,
    })
    .select(PRODUCT_COLUMNS)
    .single();

  if (error || !data) {
    throw new HttpError(500, `Failed to create product: ${error?.message ?? 'Unknown error'}`);
  }

  return mapProductRow(data as Record<string, unknown>);
}

export async function updateVendorProduct(
  vendorId: string,
  productId: string,
  body: UpdateProductBody,
): Promise<Product> {
  let previousImageUrl: string | null = null;

  if (body.image_url !== undefined) {
    const { data: existing, error: fetchError } = await supabase
      .from('products')
      .select('id, image_url')
      .eq('id', productId)
      .eq('vendor_id', vendorId)
      .maybeSingle();

    if (fetchError) {
      throw new HttpError(500, `Failed to inspect product: ${fetchError.message}`);
    }
    if (!existing) {
      throw new HttpError(404, 'Product not found');
    }

    previousImageUrl = typeof existing.image_url === 'string' ? existing.image_url : null;
  }

  const updates: Record<string, unknown> = {};
  if (body.name !== undefined) updates.name = body.name;
  if (body.category !== undefined) updates.category = body.category;
  if (body.price_ngn !== undefined) updates.price_ngn = body.price_ngn;
  if (body.image_url !== undefined) updates.image_url = body.image_url;
  if (body.in_stock !== undefined) updates.in_stock = body.in_stock;
  if (body.sort_order !== undefined) updates.sort_order = body.sort_order;

  const { data, error } = await supabase
    .from('products')
    .update(updates)
    .eq('id', productId)
    .eq('vendor_id', vendorId)
    .select(PRODUCT_COLUMNS)
    .maybeSingle();

  if (error) {
    throw new HttpError(500, `Failed to update product: ${error.message}`);
  }

  if (!data) {
    throw new HttpError(404, 'Product not found');
  }

  const updatedProduct = mapProductRow(data as Record<string, unknown>);

  if (
    body.image_url !== undefined &&
    previousImageUrl &&
    previousImageUrl !== updatedProduct.image_url
  ) {
    await removeVendorOwnedImage(vendorId, previousImageUrl);
  }

  return updatedProduct;
}

export async function deleteVendorProduct(
  vendorId: string,
  productId: string,
): Promise<{ deletedId: string }> {
  const { data, error } = await supabase
    .from('products')
    .delete()
    .eq('id', productId)
    .eq('vendor_id', vendorId)
    .select('id, image_url')
    .maybeSingle();

  if (error) {
    throw new HttpError(500, `Failed to delete product: ${error.message}`);
  }

  if (!data) {
    throw new HttpError(404, 'Product not found');
  }

  const oldImageUrl = typeof data.image_url === 'string' ? data.image_url : null;
  if (oldImageUrl) {
    await removeVendorOwnedImage(vendorId, oldImageUrl);
  }

  return { deletedId: String(data.id) };
}
