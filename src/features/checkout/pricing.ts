import type { CheckoutTotals, OrderReceipt, ReceiptOrder } from './types';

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
  const { subtotalCents, taxCents } = calculateCheckoutTotals(
    calculateSubtotal(items),
  );

  return {
    orderId: id,
    status,
    subtotalCents,
    taxCents,
    totalCents,
    isConfirmationEmailSent: confirmationEmailSentAt !== null,
  };
}
