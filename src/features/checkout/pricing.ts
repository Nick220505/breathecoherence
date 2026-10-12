import type { CheckoutTotals } from './types';

export const SALES_TAX_RATE = 0.06;

export function calculateCheckoutTotals(subtotal: number): CheckoutTotals {
  const tax = Number((subtotal * SALES_TAX_RATE).toFixed(2));

  return {
    subtotal: Number(subtotal.toFixed(2)),
    tax,
    total: Number((subtotal + tax).toFixed(2)),
    isTaxApplicable: true,
  };
}
