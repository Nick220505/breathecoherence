import { describe, expect, test } from 'vitest';

import { getOrderReceipt } from './receipt';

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
