import { normalizeWhatsAppDigits } from '@shared/delivery';
import type { DeliveryZone, UpdateVendorSettingsRequest, VendorPublic } from '@shared/types';

export const DEFAULT_NOTES_PLACEHOLDER = 'Add any delivery instructions or notes';
export const MAX_DELIVERY_ZONES = 30;

export const ACCENT_COLOR_PRESETS = [
  { label: 'Charcoal', hex: '#111827' },
  { label: 'Forest', hex: '#065f46' },
  { label: 'Terracotta', hex: '#9a3412' },
  { label: 'Royal Navy', hex: '#1e3a8a' },
  { label: 'Burgundy', hex: '#881337' },
  { label: 'Espresso', hex: '#44403c' },
  { label: 'Deep Teal', hex: '#115e59' },
  { label: 'Ochre', hex: '#a16207' },
] as const;

export interface DeliveryZoneDraft {
  uid: string;
  label: string;
  feeText: string;
}

export interface SettingsFormDraft {
  name: string;
  whatsappNumber: string;
  accentColor: string;
  logoUrl: string;
  deliveryZones: DeliveryZoneDraft[];
  bankDetails: string;
  orderNotesPlaceholder: string;
}

export interface SettingsValidationErrors {
  name?: string;
  whatsappNumber?: string;
  accentColor?: string;
  logoUrl?: string;
  deliveryZones?: string;
  zoneErrors: Record<string, string>;
  bankDetails?: string;
  orderNotesPlaceholder?: string;
}

const HEX_6_REGEX = /^#[0-9a-f]{6}$/i;
const HEX_3_REGEX = /^#[0-9a-f]{3}$/i;

let nextZoneCounter = 1;

export function createZoneUid(): string {
  const id = `zone-${nextZoneCounter}`;
  nextZoneCounter += 1;
  return id;
}

export function normalizeHexColorInput(raw: string): string | null {
  const trimmed = raw.trim();
  if (HEX_6_REGEX.test(trimmed)) {
    return trimmed.toLowerCase();
  }
  if (HEX_3_REGEX.test(trimmed)) {
    const [, r, g, b] = trimmed;
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
  }
  return null;
}

export function createSettingsDraft(vendor: VendorPublic): SettingsFormDraft {
  return {
    name: vendor.name,
    whatsappNumber: vendor.whatsapp_number,
    accentColor: normalizeHexColorInput(vendor.accent_color) ?? '#111827',
    logoUrl: vendor.logo_url ?? '',
    deliveryZones: vendor.delivery_zones.map((zone) => ({
      uid: createZoneUid(),
      label: zone.label,
      feeText: String(Math.max(0, Math.round(zone.fee))),
    })),
    bankDetails: vendor.bank_details,
    orderNotesPlaceholder: vendor.order_notes_placeholder,
  };
}

export function moveDeliveryZone(
  zones: DeliveryZoneDraft[],
  index: number,
  direction: 'up' | 'down',
): DeliveryZoneDraft[] {
  const targetIndex = direction === 'up' ? index - 1 : index + 1;
  if (index < 0 || index >= zones.length || targetIndex < 0 || targetIndex >= zones.length) {
    return zones;
  }

  const next = [...zones];
  const [moved] = next.splice(index, 1);
  next.splice(targetIndex, 0, moved);
  return next;
}

export function createNextPickupZone(zones: DeliveryZoneDraft[]): DeliveryZoneDraft {
  const existingLabels = new Set(zones.map((z) => z.label.trim().toLowerCase()));
  const candidates = ['Pickup', 'Store Pickup', 'Self Pickup'];

  let chosen = candidates.find((candidate) => !existingLabels.has(candidate.toLowerCase()));
  if (!chosen) {
    let suffix = 2;
    while (existingLabels.has(`pickup ${suffix}`)) {
      suffix += 1;
    }
    chosen = `Pickup ${suffix}`;
  }

  return {
    uid: createZoneUid(),
    label: chosen,
    feeText: '0',
  };
}

function parseZoneFee(feeText: string): number | null {
  const trimmed = feeText.trim();
  if (trimmed === '') {
    return 0;
  }
  if (!/^\d+$/.test(trimmed)) {
    return null;
  }
  const parsed = Number.parseInt(trimmed, 10);
  if (!Number.isSafeInteger(parsed) || parsed < 0 || parsed > 10_000_000) {
    return null;
  }
  return parsed;
}

export function validateSettingsDraft(draft: SettingsFormDraft): SettingsValidationErrors {
  const errors: SettingsValidationErrors = { zoneErrors: {} };

  const trimmedName = draft.name.trim();
  if (trimmedName.length < 2) {
    errors.name = 'Store name must be at least 2 characters.';
  } else if (trimmedName.length > 120) {
    errors.name = 'Store name must be 120 characters or less.';
  }

  const normalizedPhone = normalizeWhatsAppDigits(draft.whatsappNumber);
  if (normalizedPhone.length < 10 || normalizedPhone.length > 15) {
    errors.whatsappNumber =
      'Enter a valid WhatsApp number (e.g. 0809 123 4567 or 2348091234567).';
  }

  if (!normalizeHexColorInput(draft.accentColor)) {
    errors.accentColor = 'Enter a valid 6-digit hex color (e.g. #111827).';
  }

  const trimmedLogo = draft.logoUrl.trim();
  if (trimmedLogo) {
    if (trimmedLogo.length > 2048) {
      errors.logoUrl = 'Logo URL is too long.';
    } else {
      try {
        const parsed = new URL(trimmedLogo);
        const isLocalDevHttp =
          import.meta.env.DEV &&
          parsed.protocol === 'http:' &&
          (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1');
        if (parsed.protocol !== 'https:' && !isLocalDevHttp) {
          errors.logoUrl = 'Logo URL must start with https://.';
        }
      } catch {
        errors.logoUrl = 'Please enter a valid logo URL or clear the field.';
      }
    }
  }

  if (draft.deliveryZones.length > MAX_DELIVERY_ZONES) {
    errors.deliveryZones = `You can configure up to ${MAX_DELIVERY_ZONES} delivery zones.`;
  }

  const seenLabels = new Map<string, string>();
  for (const zone of draft.deliveryZones) {
    const trimmedLabel = zone.label.trim();
    const fee = parseZoneFee(zone.feeText);

    if (!trimmedLabel) {
      errors.zoneErrors[zone.uid] = 'Zone name is required.';
      continue;
    }

    if (trimmedLabel.length > 100) {
      errors.zoneErrors[zone.uid] = 'Zone name must be 100 characters or less.';
      continue;
    }

    const lowered = trimmedLabel.toLowerCase();
    const firstUid = seenLabels.get(lowered);
    if (firstUid) {
      errors.zoneErrors[zone.uid] = 'Duplicate zone name — each zone must be unique.';
      continue;
    }
    seenLabels.set(lowered, zone.uid);

    if (fee === null) {
      errors.zoneErrors[zone.uid] = 'Fee must be a whole Naira amount (0 – 10,000,000).';
    }
  }

  if (draft.bankDetails.trim().length > 600) {
    errors.bankDetails = 'Bank details must be 600 characters or less.';
  }

  if (draft.orderNotesPlaceholder.trim().length > 160) {
    errors.orderNotesPlaceholder = 'Order notes prompt must be 160 characters or less.';
  }

  return errors;
}

export function hasSettingsErrors(errors: SettingsValidationErrors): boolean {
  return Boolean(
    errors.name ||
      errors.whatsappNumber ||
      errors.accentColor ||
      errors.logoUrl ||
      errors.deliveryZones ||
      errors.bankDetails ||
      errors.orderNotesPlaceholder ||
      Object.keys(errors.zoneErrors).length > 0,
  );
}

export function buildSettingsPayload(draft: SettingsFormDraft): UpdateVendorSettingsRequest {
  const deliveryZones: DeliveryZone[] = draft.deliveryZones.map((zone) => ({
    label: zone.label.trim(),
    fee: parseZoneFee(zone.feeText) ?? 0,
  }));

  return {
    name: draft.name.trim(),
    whatsapp_number: normalizeWhatsAppDigits(draft.whatsappNumber),
    accent_color: normalizeHexColorInput(draft.accentColor) ?? '#111827',
    logo_url: draft.logoUrl.trim() || null,
    delivery_zones: deliveryZones,
    bank_details: draft.bankDetails.trim(),
    order_notes_placeholder: draft.orderNotesPlaceholder.trim() || DEFAULT_NOTES_PLACEHOLDER,
  };
}

export function isSettingsDirty(draft: SettingsFormDraft, vendor: VendorPublic): boolean {
  const next = buildSettingsPayload(draft);
  const currentAccent = normalizeHexColorInput(vendor.accent_color) ?? '#111827';
  const currentWhatsapp = normalizeWhatsAppDigits(vendor.whatsapp_number);
  const currentLogo = vendor.logo_url?.trim() || null;
  const currentPlaceholder = vendor.order_notes_placeholder.trim() || DEFAULT_NOTES_PLACEHOLDER;

  if (
    next.name !== vendor.name.trim() ||
    next.whatsapp_number !== currentWhatsapp ||
    next.accent_color !== currentAccent ||
    next.logo_url !== currentLogo ||
    next.bank_details !== vendor.bank_details.trim() ||
    next.order_notes_placeholder !== currentPlaceholder
  ) {
    return true;
  }

  const nextZones = next.delivery_zones ?? [];
  if (nextZones.length !== vendor.delivery_zones.length) {
    return true;
  }

  for (let i = 0; i < nextZones.length; i += 1) {
    const a = nextZones[i];
    const b = vendor.delivery_zones[i];
    if (a.label !== b.label.trim() || a.fee !== Math.max(0, Math.round(b.fee))) {
      return true;
    }
  }

  return false;
}
