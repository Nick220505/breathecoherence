import { describe, expect, test } from 'vitest';

import { isPaidWithoutStock, isPaymentIncomplete } from './payment-state';
import type { OrderStatus, PaymentMethod } from './schema';

describe('order payment state', () => {
  test.each<{
    status: OrderStatus;
    paymentMethod: PaymentMethod | null;
    isPaidWithoutStockAt: boolean;
    isIncomplete: boolean;
    isUnfulfilled: boolean;
  }>([
    {
      status: 'PENDING',
      paymentMethod: 'CARD',
      isPaidWithoutStockAt: false,
      isIncomplete: true,
      isUnfulfilled: false,
    },
    {
      status: 'PENDING',
      paymentMethod: 'PAYPAL',
      isPaidWithoutStockAt: false,
      isIncomplete: true,
      isUnfulfilled: false,
    },
    {
      status: 'PENDING',
      paymentMethod: 'CARD',
      isPaidWithoutStockAt: true,
      isIncomplete: false,
      isUnfulfilled: true,
    },
    {
      status: 'PENDING',
      paymentMethod: 'PHYSICAL',
      isPaidWithoutStockAt: false,
      isIncomplete: false,
      isUnfulfilled: false,
    },
    {
      status: 'PENDING',
      paymentMethod: null,
      isPaidWithoutStockAt: false,
      isIncomplete: false,
      isUnfulfilled: false,
    },
    {
      status: 'PAID',
      paymentMethod: 'CARD',
      isPaidWithoutStockAt: true,
      isIncomplete: false,
      isUnfulfilled: false,
    },
  ])(
    '$status $paymentMethod with a payment without stock $isPaidWithoutStockAt',
    ({
      status,
      paymentMethod,
      isPaidWithoutStockAt,
      isIncomplete,
      isUnfulfilled,
    }) => {
      const order = {
        status,
        paymentMethod,
        paidWithoutStockAt: isPaidWithoutStockAt ? new Date() : null,
      };

      expect(isPaymentIncomplete(order)).toBe(isIncomplete);
      expect(isPaidWithoutStock(order)).toBe(isUnfulfilled);
    },
  );
});
