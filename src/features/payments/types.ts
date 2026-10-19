import type { UserSummary } from '@/features/users/types';

export interface PaymentDetails {
  paymentIntentId: string;
  orderId: string;
  status: string;
  amountCents: number;
}

export interface WebhookResponse {
  received: boolean;
}

export type PaymentRequester = Pick<UserSummary, 'id' | 'role'>;
