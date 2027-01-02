import type { Payment, PaymentProvider } from '@/features/payments/schema';

import type { Refund } from './schema';

export type OrderRefund = Pick<
  Refund,
  'id' | 'orderId' | 'amountCents' | 'status' | 'failureReason' | 'createdAt'
> & {
  provider: PaymentProvider | null;
  isSent: boolean;
};

export type RefundWithPayment = Refund & {
  payment: Pick<Payment, 'provider' | 'providerPaymentId'> | null;
};

export type RefundToSend = Pick<
  Refund,
  'id' | 'orderId' | 'amountCents' | 'attempt' | 'providerRefundId'
> &
  Pick<Payment, 'provider' | 'providerPaymentId'>;

export type ProviderRefund = Pick<Refund, 'status' | 'failureReason'> & {
  providerRefundId: string;
};

export type DashboardRefund = Pick<Refund, 'amountCents'> & {
  payment: Pick<Payment, 'id' | 'orderId'>;
  providerRefund: ProviderRefund;
};

export type DashboardRefundInsert = Pick<Refund, 'orderId' | 'amountCents'> & {
  paymentId: string;
  providerRefundId: string;
};

export type ProviderRefundUpdate = ProviderRefund &
  Pick<Refund, 'id' | 'attempt'>;
