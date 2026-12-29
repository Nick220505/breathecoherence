import { describe, expect, test } from 'vitest';

import { calculateFixedTax } from './fixed-tax';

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
