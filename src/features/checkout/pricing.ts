import type { CheckoutTotals } from './types';

const SALES_TAX_RATE_BASIS_POINTS = 600;
const BASIS_POINTS = 10_000;

export function calculateCheckoutTotals(subtotalCents: number): CheckoutTotals {
  const taxCents = Math.round(
    (subtotalCents * SALES_TAX_RATE_BASIS_POINTS) / BASIS_POINTS,
  );

  return {
    subtotalCents,
    taxCents,
    totalCents: subtotalCents + taxCents,
    isTaxApplicable: true,
  };
}
