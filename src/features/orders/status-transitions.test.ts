import { describe, expect, test } from 'vitest';

import type { OrderStatus, PaymentMethod } from './schema';
import { getNextOrderStatuses } from './status-transitions';
import type { OrderEditableStatus } from './validators';

describe('getNextOrderStatuses', () => {
  test.each<{
    status: OrderStatus;
    paymentMethod: PaymentMethod | null;
    nextStatuses: OrderEditableStatus[];
  }>([
    { status: 'PENDING', paymentMethod: 'CARD', nextStatuses: ['PAID'] },
    { status: 'PENDING', paymentMethod: 'PAYPAL', nextStatuses: ['PAID'] },
    { status: 'PENDING', paymentMethod: null, nextStatuses: ['PAID'] },
    {
      status: 'PENDING',
      paymentMethod: 'PHYSICAL',
      nextStatuses: ['PAID', 'CANCELLED'],
    },
    { status: 'PAID', paymentMethod: 'CARD', nextStatuses: ['SHIPPED'] },
    { status: 'PAID', paymentMethod: 'PHYSICAL', nextStatuses: ['SHIPPED'] },
    { status: 'SHIPPED', paymentMethod: 'CARD', nextStatuses: [] },
    { status: 'RETURNED', paymentMethod: 'CARD', nextStatuses: [] },
    { status: 'CANCELLED', paymentMethod: 'PHYSICAL', nextStatuses: [] },
  ])(
    'offers $nextStatuses for a $status $paymentMethod order',
    ({ status, paymentMethod, nextStatuses }) => {
      expect(
        getNextOrderStatuses({
          status,
          paymentMethod,
          paidWithoutStockAt: null,
        }),
      ).toEqual(nextStatuses);
    },
  );

  test('lets the staff pay or cancel an online order that was paid without stock', () => {
    expect(
      getNextOrderStatuses({
        status: 'PENDING',
        paymentMethod: 'CARD',
        paidWithoutStockAt: new Date(),
      }),
    ).toEqual(['PAID', 'CANCELLED']);
  });
});
