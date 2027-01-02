import { describe, expect, test } from 'vitest';

import { getRefundCents } from './refund-amount';

const item = {
  priceCents: 1999,
  quantity: 3,
  returnedUnits: 0,
  requestedUnits: 0,
};

describe('getRefundCents', () => {
  test('gives back the whole order, tax included', () => {
    expect(getRefundCents(6357, [{ ...item, requestedUnits: 3 }])).toBe(6357);
  });

  test('gives back the tax of the returned units only', () => {
    expect(
      getRefundCents(10_600, [
        { ...item, priceCents: 2500, quantity: 2, requestedUnits: 1 },
        { ...item, priceCents: 5000, quantity: 1 },
      ]),
    ).toBe(2650);
  });

  test('returning unit by unit adds up to exactly the total', () => {
    const refunds = [0, 1, 2].map((returnedUnits) =>
      getRefundCents(6357, [{ ...item, returnedUnits, requestedUnits: 1 }]),
    );

    expect(refunds.reduce((sum, cents) => sum + cents, 0)).toBe(6357);
  });

  test('never pays for more units than the order still has', () => {
    expect(
      getRefundCents(6357, [{ ...item, returnedUnits: 2, requestedUnits: 3 }]),
    ).toBe(2119);
    expect(
      getRefundCents(6357, [{ ...item, returnedUnits: 3, requestedUnits: 1 }]),
    ).toBe(0);
  });

  test('gives nothing back for free products', () => {
    expect(
      getRefundCents(0, [{ ...item, priceCents: 0, requestedUnits: 1 }]),
    ).toBe(0);
  });
});
