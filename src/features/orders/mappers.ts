import type { DeliveryDetails, ShippingAddress } from './types';
import type { Checkout } from './validators';

export function toDeliveryDetails({
  name,
  email,
  address,
  city,
  state,
  postalCode,
  orderNotes,
}: Checkout): DeliveryDetails {
  return {
    customerName: name,
    customerEmail: email,
    shippingAddress: address,
    shippingCity: city,
    shippingState: state,
    shippingZipCode: postalCode,
    notes: orderNotes?.trim() || null,
  };
}

export function toShippingAddress({
  shippingAddress,
  shippingCity,
  shippingState,
  shippingZipCode,
}: Pick<
  DeliveryDetails,
  'shippingAddress' | 'shippingCity' | 'shippingState' | 'shippingZipCode'
>): ShippingAddress {
  return {
    address: shippingAddress,
    city: shippingCity,
    state: shippingState,
    zipCode: shippingZipCode,
  };
}
