import { describe, expect, test } from 'vitest';

import { toDeliveryDetails, toShippingAddress } from './mappers';

const checkout = {
  name: 'Jane Doe',
  email: 'jane@example.com',
  address: '1 Main Street',
  city: 'Miami',
  state: 'FL',
  postalCode: '33101',
};

const deliveryDetails = {
  customerName: 'Jane Doe',
  customerEmail: 'jane@example.com',
  shippingAddress: '1 Main Street',
  shippingCity: 'Miami',
  shippingState: 'FL',
  shippingZipCode: '33101',
  notes: null,
};

describe('toDeliveryDetails', () => {
  test('converts the checkout form into the details stored on the order', () => {
    expect(toDeliveryDetails(checkout)).toEqual(deliveryDetails);
  });

  test.each([
    { orderNotes: '  Ring twice  ', notes: 'Ring twice' },
    { orderNotes: '   ', notes: null },
    { orderNotes: '', notes: null },
    { orderNotes: undefined, notes: null },
  ])('stores the notes "$orderNotes" as $notes', ({ orderNotes, notes }) => {
    expect(toDeliveryDetails({ ...checkout, orderNotes }).notes).toBe(notes);
  });
});

describe('toShippingAddress', () => {
  test('keeps only the address of the delivery details', () => {
    expect(toShippingAddress(deliveryDetails)).toEqual({
      address: '1 Main Street',
      city: 'Miami',
      state: 'FL',
      zipCode: '33101',
    });
  });
});
