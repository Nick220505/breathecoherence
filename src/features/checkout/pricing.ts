import {
  FLORIDA_TAX_BASIS_POINTS,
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

const getTaxBasisPoints = ({
  isStorePickup,
  shippingState,
}: Pick<CheckoutTotalsInput, 'isStorePickup' | 'shippingState'>):
  number | null => {
  if (isStorePickup)
    return FLORIDA_TAX_BASIS_POINTS + STORE_COUNTY_TAX_BASIS_POINTS;
  if (!shippingState) return null;
  return shippingState === STORE_STATE ? FLORIDA_TAX_BASIS_POINTS : 0;
};

export function calculateCheckoutTotals({
  subtotalCents,
  ...destination
}: CheckoutTotalsInput): CheckoutTotals {
  const taxBasisPoints = getTaxBasisPoints(destination);
  const taxCents =
    taxBasisPoints === null
      ? null
      : Math.round((subtotalCents * taxBasisPoints) / BASIS_POINTS);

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
