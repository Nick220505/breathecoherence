import type { SalesTax } from '@/features/taxes/types';

import {
  FLORIDA_TAX_BASIS_POINTS,
  STORE_COUNTY,
  STORE_COUNTY_TAX_BASIS_POINTS,
  STORE_STATE,
} from './constants';
import type {
  CheckoutTotals,
  CheckoutTotalsInput,
  OrderReceipt,
  ReceiptOrder,
} from './types';

const BASIS_POINTS = 10_000;

const NO_TAX: SalesTax = {
  stateTaxCents: 0,
  countyTaxCents: 0,
  taxCounty: null,
};

export function calculateFixedTax({
  subtotalCents,
  isStorePickup,
  shippingState,
}: Pick<
  CheckoutTotalsInput,
  'subtotalCents' | 'isStorePickup' | 'shippingState'
>): SalesTax | null {
  if (!isStorePickup)
    return shippingState && shippingState !== STORE_STATE ? NO_TAX : null;

  const getTaxCents = (basisPoints: number) =>
    Math.round((subtotalCents * basisPoints) / BASIS_POINTS);
  const stateTaxCents = getTaxCents(FLORIDA_TAX_BASIS_POINTS);
  const taxCents = getTaxCents(
    FLORIDA_TAX_BASIS_POINTS + STORE_COUNTY_TAX_BASIS_POINTS,
  );
  return {
    stateTaxCents,
    countyTaxCents: taxCents - stateTaxCents,
    taxCounty: STORE_COUNTY,
  };
}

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

export function calculateSubtotal(items: ReceiptOrder['items']): number {
  return items.reduce(
    (subtotalCents, { priceCents, quantity }) =>
      subtotalCents + priceCents * quantity,
    0,
  );
}

export function getOrderReceipt({
  id,
  status,
  totalCents,
  confirmationEmailSentAt,
  items,
}: ReceiptOrder): OrderReceipt {
  const subtotalCents = calculateSubtotal(items);

  return {
    orderId: id,
    status,
    subtotalCents,
    taxCents: totalCents - subtotalCents,
    totalCents,
    isConfirmationEmailSent: confirmationEmailSentAt !== null,
  };
}
