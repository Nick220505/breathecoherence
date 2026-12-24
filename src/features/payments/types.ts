import type Stripe from 'stripe';

import type { OrderReceipt } from '@/features/checkout/types';
import type { OrderConfirmationEmailData } from '@/features/orders/types';
import type { UserSummary } from '@/features/users/types';

import type { PaymentIntentMetadata } from './validators';

export interface CardPayment {
  paymentIntent: Stripe.PaymentIntent;
  metadata: PaymentIntentMetadata;
}

export interface PaymentDetails {
  paymentIntentId: string;
  status: string;
  receipt: OrderReceipt;
}

export interface WebhookResponse {
  received: boolean;
}

export type OrderEmailRecipient = Partial<
  Pick<
    OrderConfirmationEmailData,
    'customerName' | 'customerEmail' | 'shippingAddress'
  >
>;

export type PaymentRequester = Pick<UserSummary, 'id' | 'role'>;
