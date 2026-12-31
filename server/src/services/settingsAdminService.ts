import type { VendorPublic } from '../../../shared/types.js';
import { supabase } from '../config/supabase.js';
import { HttpError } from '../middleware/errorHandler.js';
import type { UpdateVendorSettingsBody } from '../schemas/settingsSchemas.js';
import { removeVendorOwnedImage } from './storageService.js';
import { mapVendorRowToPublic, PUBLIC_VENDOR_COLUMNS } from './storeService.js';

export async function updateVendorSettings(
  vendorId: string,
  body: UpdateVendorSettingsBody,
): Promise<VendorPublic> {
  let previousLogoUrl: string | null = null;

  if (body.logo_url !== undefined) {
    const { data: existing, error: fetchError } = await supabase
      .from('vendors')
      .select('id, logo_url')
      .eq('id', vendorId)
      .maybeSingle();

    if (fetchError) {
      console.error('[admin-settings] Failed to inspect store settings:', fetchError);
      throw new HttpError(
        500,
        'Could not save your store settings right now. Please try again.',
        undefined,
        'SETTINGS_UPDATE_FAILED',
      );
    }
    if (!existing) {
      throw new HttpError(404, 'Store not found', undefined, 'STORE_NOT_FOUND');
    }

    previousLogoUrl = typeof existing.logo_url === 'string' ? existing.logo_url : null;
  }

  // Explicitly whitelist mutable columns — never modify id, slug, or admin_pin_hash
  const updates: Record<string, unknown> = {};
  if (body.name !== undefined) updates.name = body.name;
  if (body.whatsapp_number !== undefined) updates.whatsapp_number = body.whatsapp_number;
  if (body.accent_color !== undefined) updates.accent_color = body.accent_color;
  if (body.logo_url !== undefined) updates.logo_url = body.logo_url;
  if (body.delivery_zones !== undefined) updates.delivery_zones = body.delivery_zones;
  if (body.bank_details !== undefined) updates.bank_details = body.bank_details;
  if (body.order_notes_placeholder !== undefined) {
    updates.order_notes_placeholder = body.order_notes_placeholder;
  }

  const { data, error } = await supabase
    .from('vendors')
    .update(updates)
    .eq('id', vendorId)
    .select(PUBLIC_VENDOR_COLUMNS)
    .maybeSingle();

  if (error) {
    console.error('[admin-settings] Failed to update store settings:', error);
    throw new HttpError(
      500,
      'Could not save your store settings right now. Please try again.',
      undefined,
      'SETTINGS_UPDATE_FAILED',
    );
  }

  if (!data) {
    throw new HttpError(404, 'Store not found', undefined, 'STORE_NOT_FOUND');
  }

  const updatedVendor = mapVendorRowToPublic(data as Record<string, unknown>);

  if (
    body.logo_url !== undefined &&
    previousLogoUrl &&
    previousLogoUrl !== updatedVendor.logo_url
  ) {
    await removeVendorOwnedImage(vendorId, previousLogoUrl);
  }

  return updatedVendor;
}
