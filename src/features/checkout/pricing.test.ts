import { describe, expect, test } from 'vitest';

import { calculateCheckoutTotals } from './pricing';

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
