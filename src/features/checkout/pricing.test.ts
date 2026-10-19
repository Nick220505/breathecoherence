import { describe, expect, test } from 'vitest';

import { calculateCheckoutTotals } from './pricing';

describe('calculateCheckoutTotals', () => {
  test('applies 6% tax to every order', () => {
    const totals = calculateCheckoutTotals(10_000);

    expect(totals).toEqual({
      subtotalCents: 10_000,
      taxCents: 600,
      totalCents: 10_600,
      isTaxApplicable: true,
    });
  });

  test('rounds the tax to the nearest cent', () => {
    const totals = calculateCheckoutTotals(1999);

    expect(totals.subtotalCents).toBe(1999);
    expect(totals.taxCents).toBe(120);
    expect(totals.totalCents).toBe(2119);
  });

  test('keeps the tax rate consistent for other amounts', () => {
    const totals = calculateCheckoutTotals(4900);

    expect(totals.subtotalCents).toBe(4900);
    expect(totals.taxCents).toBe(294);
    expect(totals.totalCents).toBe(5194);
  });
});
