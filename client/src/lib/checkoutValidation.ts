import { isPickupZone, sanitizePhoneDigits } from '@shared/delivery';
import type { DeliveryZone } from '@shared/types';

export { isPickupZone };

export const MAX_CHECKOUT_NAME_LENGTH = 120;
export const MAX_CHECKOUT_PHONE_LENGTH = 30;
export const MAX_CHECKOUT_ADDRESS_LENGTH = 300;
export const MAX_CHECKOUT_NOTES_LENGTH = 500;
export const MAX_CHECKOUT_DISTINCT_ITEMS = 50;

const ALLOWED_PHONE_CHARS_REGEX = /^[\d\s+\-().]+$/;

export interface CheckoutFormInput {
  customerName: string;
  customerPhone: string;
  deliveryZone: string;
  deliveryAddress: string;
  orderNotes: string;
  itemCount: number;
  distinctItemCount?: number;
}

export interface CheckoutFieldErrors {
  items?: string;
  customerName?: string;
  customerPhone?: string;
  deliveryZone?: string;
  deliveryAddress?: string;
  orderNotes?: string;
}

/**
 * Extracts raw digits from a phone string for format-agnostic length checks.
 */
export function extractPhoneDigits(phone: string): string {
  return sanitizePhoneDigits(phone);
}

export function validateCheckoutForm(
  input: CheckoutFormInput,
  availableZones: DeliveryZone[],
): CheckoutFieldErrors {
  const errors: CheckoutFieldErrors = {};

  if (input.itemCount <= 0) {
    errors.items = 'Add at least one in-stock item before placing an order.';
  } else if (
    input.distinctItemCount !== undefined &&
    input.distinctItemCount > MAX_CHECKOUT_DISTINCT_ITEMS
  ) {
    errors.items = `You can include up to ${MAX_CHECKOUT_DISTINCT_ITEMS} different items in one order.`;
  }

  const trimmedName = input.customerName.trim();
  if (trimmedName.length < 2) {
    errors.customerName = 'Please enter your full name.';
  } else if (trimmedName.length > MAX_CHECKOUT_NAME_LENGTH) {
    errors.customerName = `Name must be ${MAX_CHECKOUT_NAME_LENGTH} characters or less.`;
  }

  const trimmedPhone = input.customerPhone.trim();
  const phoneDigits = extractPhoneDigits(trimmedPhone);
  if (trimmedPhone.length > MAX_CHECKOUT_PHONE_LENGTH) {
    errors.customerPhone = 'Phone number is too long.';
  } else if (trimmedPhone && !ALLOWED_PHONE_CHARS_REGEX.test(trimmedPhone)) {
    errors.customerPhone = 'Phone number may only contain digits, spaces, +, -, or parentheses.';
  } else if (phoneDigits.length < 10 || phoneDigits.length > 15) {
    errors.customerPhone = 'Enter a valid phone or WhatsApp number (e.g. 0803 123 4567).';
  }

  if (availableZones.length > 0) {
    const matchedZone = availableZones.some((zone) => zone.label === input.deliveryZone);
    if (!matchedZone) {
      errors.deliveryZone = 'Please select a delivery or pickup option.';
    }
  }

  const pickup = isPickupZone(input.deliveryZone);
  const trimmedAddress = input.deliveryAddress.trim();
  if (!pickup && trimmedAddress.length < 5) {
    errors.deliveryAddress = 'Please enter your delivery street address and landmark.';
  } else if (!pickup && trimmedAddress.length > MAX_CHECKOUT_ADDRESS_LENGTH) {
    errors.deliveryAddress = `Delivery address must be ${MAX_CHECKOUT_ADDRESS_LENGTH} characters or less.`;
  }

  if (input.orderNotes.trim().length > MAX_CHECKOUT_NOTES_LENGTH) {
    errors.orderNotes = `Order notes must be ${MAX_CHECKOUT_NOTES_LENGTH} characters or less.`;
  }

  return errors;
}

export function hasCheckoutErrors(errors: CheckoutFieldErrors): boolean {
  return Object.keys(errors).length > 0;
}
