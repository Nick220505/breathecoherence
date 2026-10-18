import { roundMoney } from '@/lib/money';

import type { CheckoutTotals } from './types';

const SALES_TAX_RATE = 0.06;

export function calculateCheckoutTotals(subtotal: number): CheckoutTotals {
  const tax = roundMoney(subtotal * SALES_TAX_RATE);

  return {
    subtotal: roundMoney(subtotal),
    tax,
    total: roundMoney(subtotal + tax),
    isTaxApplicable: true,
  };
}
