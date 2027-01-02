import type { OrderRefund, RefundWithPayment } from './types';

export function toOrderRefund({
  id,
  orderId,
  amountCents,
  status,
  failureReason,
  createdAt,
  providerRefundId,
  payment,
}: RefundWithPayment): OrderRefund {
  return {
    id,
    orderId,
    amountCents,
    status,
    failureReason,
    createdAt,
    provider: payment?.provider ?? null,
    isSent: providerRefundId !== null,
  };
}
