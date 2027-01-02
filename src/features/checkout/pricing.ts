import { calculateFixedTax } from '@/features/taxes/fixed-tax';

import type { CheckoutTotals, CheckoutTotalsInput } from './types';

export function calculateCheckoutTotals({
  floridaDeliveryTaxCents,
  ...order
}: CheckoutTotalsInput): CheckoutTotals {
  const { subtotalCents, shippingState } = order;
  const fixedTax = calculateFixedTax(order);
  const quotedTaxCents = shippingState ? floridaDeliveryTaxCents : null;
  const taxCents = fixedTax
    ? fixedTax.stateTaxCents + fixedTax.countyTaxCents
    : quotedTaxCents;

  return {
    subtotalCents,
    taxCents,
    totalCents: subtotalCents + (taxCents ?? 0),
  };
}
