import { describe, expect, test } from 'vitest';

import { toOrderRefund } from './mappers';
import type { RefundWithPayment } from './types';

const refund: RefundWithPayment = {
  id: 'refund-1',
  orderId: 'order-1',
  returnRequestId: 'return-1',
  paymentId: 'payment-1',
  amountCents: 2_140,
  status: 'SUCCEEDED',
  attempt: 2,
  providerRefundId: 're_1',
  failureReason: null,
  createdAt: new Date('2026-01-03T00:00:00Z'),
  updatedAt: new Date('2026-01-04T00:00:00Z'),
  payment: { provider: 'STRIPE', providerPaymentId: 'pi_1' },
};

describe('toOrderRefund', () => {
  test('shows the refund without the ids of the payment provider', () => {
    expect(toOrderRefund(refund)).toEqual({
      id: 'refund-1',
      orderId: 'order-1',
      amountCents: 2_140,
      status: 'SUCCEEDED',
      failureReason: null,
      createdAt: refund.createdAt,
      provider: 'STRIPE',
      isSent: true,
    });
  });

  test('has no provider when the order was paid in person', () => {
    expect(
      toOrderRefund({
        ...refund,
        paymentId: null,
        providerRefundId: null,
        payment: null,
      }),
    ).toMatchObject({ provider: null, isSent: false });
  });
});
