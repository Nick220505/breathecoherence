import { describe, expect, test } from 'vitest';

import {
  calculateCheckoutTotals,
  calculateFixedTax,
  getOrderReceipt,
} from './pricing';

describe('calculateCheckoutTotals', () => {
  test.each([
    {
      order: 'shipped within Florida',
      isStorePickup: false,
      shippingState: 'FL',
      taxCents: 700,
    },
    {
      order: 'shipped to another state',
      isStorePickup: false,
      shippingState: 'TX',
      taxCents: 0,
    },
    {
      order: 'shipped to the District of Columbia',
      isStorePickup: false,
      shippingState: 'DC',
      taxCents: 0,
    },
    {
      order: 'collected by a customer from Florida',
      isStorePickup: true,
      shippingState: 'FL',
      taxCents: 750,
    },
    {
      order: 'collected by a customer from another state',
      isStorePickup: true,
      shippingState: 'TX',
      taxCents: 750,
    },
    {
      order: 'collected by a customer who has not typed the address',
      isStorePickup: true,
      shippingState: '',
      taxCents: 750,
    },
  ])(
    'charges $taxCents cents of tax on $100 $order',
    ({ isStorePickup, shippingState, taxCents }) => {
      const totals = calculateCheckoutTotals({
        subtotalCents: 10_000,
        isStorePickup,
        shippingState,
        floridaDeliveryTaxCents: 700,
      });

      expect(totals).toEqual({
        subtotalCents: 10_000,
        taxCents,
        totalCents: 10_000 + taxCents,
      });
    },
  );

  test('leaves the tax out until the customer chooses a state', () => {
    const totals = calculateCheckoutTotals({
      subtotalCents: 10_000,
      isStorePickup: false,
      shippingState: '',
      floridaDeliveryTaxCents: 700,
    });

    expect(totals).toEqual({
      subtotalCents: 10_000,
      taxCents: null,
      totalCents: 10_000,
    });
  });

  test.each([
    { subtotalCents: 1999, taxCents: 150 },
    { subtotalCents: 1990, taxCents: 149 },
    { subtotalCents: 1020, taxCents: 77 },
  ])(
    'rounds the tax of $subtotalCents cents collected at the store to $taxCents',
    ({ subtotalCents, taxCents }) => {
      const totals = calculateCheckoutTotals({
        subtotalCents,
        isStorePickup: true,
        shippingState: 'FL',
        floridaDeliveryTaxCents: null,
      });

      expect(totals.taxCents).toBe(taxCents);
    },
  );
});

describe('calculateFixedTax', () => {
  test('splits the tax of a collected order between the state and the county', () => {
    expect(
      calculateFixedTax({
        subtotalCents: 1999,
        isStorePickup: true,
        shippingState: 'TX',
      }),
    ).toEqual({ stateTaxCents: 120, countyTaxCents: 30, taxCounty: 'Osceola' });
  });

  test('does not know the tax of a delivery in Florida', () => {
    expect(
      calculateFixedTax({
        subtotalCents: 1999,
        isStorePickup: false,
        shippingState: 'FL',
      }),
    ).toBeNull();
  });
});

describe('getOrderReceipt', () => {
  test('shows the subtotal, the tax and the charged total', () => {
    const receipt = getOrderReceipt({
      id: 'order-1',
      status: 'PAID',
      totalCents: 5194,
      confirmationEmailSentAt: new Date(),
      items: [
        { priceCents: 1200, quantity: 2 },
        { priceCents: 2500, quantity: 1 },
      ],
    });

    expect(receipt).toEqual({
      orderId: 'order-1',
      status: 'PAID',
      subtotalCents: 4900,
      taxCents: 294,
      totalCents: 5194,
      isConfirmationEmailSent: true,
    });
  });

  test('shows no tax for an order that was charged without it', () => {
    const receipt = getOrderReceipt({
      id: 'order-1',
      status: 'PAID',
      totalCents: 2400,
      confirmationEmailSentAt: null,
      items: [{ priceCents: 1200, quantity: 2 }],
    });

    expect(receipt.taxCents).toBe(0);
  });

  test('does not claim an email that was not sent', () => {
    const { isConfirmationEmailSent } = getOrderReceipt({
      id: 'order-1',
      status: 'PAID',
      totalCents: 0,
      confirmationEmailSentAt: null,
      items: [],
    });

    expect(isConfirmationEmailSent).toBe(false);
  });
});
