import type { Order } from './schema';

export function isPaidWithoutStock({
  status,
  paidWithoutStockAt,
}: Pick<Order, 'status' | 'paidWithoutStockAt'>): boolean {
  return status === 'PENDING' && paidWithoutStockAt !== null;
}

export function isPaymentIncomplete({
  status,
  paymentMethod,
  paidWithoutStockAt,
}: Pick<Order, 'status' | 'paymentMethod' | 'paidWithoutStockAt'>): boolean {
  return (
    status === 'PENDING' &&
    (paymentMethod === 'CARD' || paymentMethod === 'PAYPAL') &&
    paidWithoutStockAt === null
  );
}
