import { describe, expect, test } from 'vitest';

import { calculateCheckoutTotals } from './validators';

describe('calculateCheckoutTotals', () => {
  test('applies 6% tax to every order', () => {
    const totals = calculateCheckoutTotals(100);

    expect(totals.subtotal).toBe(100);
    expect(totals.tax).toBe(6);
    expect(totals.total).toBe(106);
  });

  test('keeps the tax rate consistent for other amounts', () => {
    const totals = calculateCheckoutTotals(49);

    expect(totals.subtotal).toBe(49);
    expect(totals.tax).toBe(2.94);
    expect(totals.total).toBe(51.94);
  });
});
