import type Stripe from 'stripe';

import type { OrderStatus } from '@/features/orders/schema';
import type {
  OrderConfirmationEmailData,
  OrderReceipt,
} from '@/features/orders/types';
import type { UserSummary } from '@/features/users/types';
import type { PayPalCapture, PayPalOrder } from '@/lib/paypal/types';

import type { PaymentIntentMetadata } from './validators';

export interface CardPayment {
  paymentIntent: Stripe.PaymentIntent;
  metadata: PaymentIntentMetadata;
}

export type OrderOutcome = 'recovered' | 'cancelled' | 'unchanged';

export interface PayPalCaptureConfirmation {
  paypalOrder: PayPalOrder;
  capture: PayPalCapture;
  orderId: string;
}

export interface PaymentDetails {
  paymentIntentId: string;
  status: string;
  receipt: OrderReceipt;
}

export interface PaymentDispute {
  id: string;
  providerName: 'Stripe' | 'PayPal';
  providerPaymentId: string | undefined;
  amountCents: number | undefined;
  reason: string | undefined;
  /** Last day to answer, as `YYYY-MM-DD`. */
  respondBy: string | undefined;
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

export interface CheckoutConfirmation {
  orderId: string;
  status: OrderStatus;
  amountCents: number;
}
