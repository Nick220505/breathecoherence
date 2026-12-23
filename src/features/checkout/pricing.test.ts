import { describe, expect, test } from 'vitest';

import { calculateCheckoutTotals, getOrderReceipt } from './pricing';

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
