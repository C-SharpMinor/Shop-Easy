import type { DeliveryZone } from '@shared/types';

export interface CheckoutFormInput {
  customerName: string;
  customerPhone: string;
  deliveryZone: string;
  deliveryAddress: string;
  orderNotes: string;
  itemCount: number;
}

export interface CheckoutFieldErrors {
  items?: string;
  customerName?: string;
  customerPhone?: string;
  deliveryZone?: string;
  deliveryAddress?: string;
}

const PICKUP_PATTERN = /\bpick[\s-]?up\b/i;

/**
 * Detects whether a delivery zone label represents customer pickup
 * (where a delivery street address is not required).
 */
export function isPickupZone(zoneLabel: string): boolean {
  return PICKUP_PATTERN.test(zoneLabel.trim());
}

/**
 * Extracts raw digits from a phone string for format-agnostic length checks.
 */
export function extractPhoneDigits(phone: string): string {
  return phone.replace(/\D/g, '');
}

export function validateCheckoutForm(
  input: CheckoutFormInput,
  availableZones: DeliveryZone[],
): CheckoutFieldErrors {
  const errors: CheckoutFieldErrors = {};

  if (input.itemCount <= 0) {
    errors.items = 'Add at least one in-stock item before placing an order.';
  }

  const trimmedName = input.customerName.trim();
  if (trimmedName.length < 2) {
    errors.customerName = 'Please enter your full name.';
  }

  const phoneDigits = extractPhoneDigits(input.customerPhone);
  if (phoneDigits.length < 10 || phoneDigits.length > 15) {
    errors.customerPhone = 'Enter a valid phone or WhatsApp number (e.g. 0803 123 4567).';
  }

  if (availableZones.length > 0) {
    const matchedZone = availableZones.some((zone) => zone.label === input.deliveryZone);
    if (!matchedZone) {
      errors.deliveryZone = 'Please select a delivery or pickup option.';
    }
  }

  const pickup = isPickupZone(input.deliveryZone);
  if (!pickup && input.deliveryAddress.trim().length < 5) {
    errors.deliveryAddress = 'Please enter your delivery street address and landmark.';
  }

  return errors;
}

export function hasCheckoutErrors(errors: CheckoutFieldErrors): boolean {
  return Object.keys(errors).length > 0;
}
