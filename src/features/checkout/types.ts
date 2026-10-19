import type { Order, OrderStatus } from '@/features/orders/schema';
import type { ValidatedCartItem } from '@/features/products/types';

export interface CheckoutTotals {
  subtotalCents: number;
  taxCents: number;
  totalCents: number;
  isTaxApplicable: boolean;
}

export interface PendingCheckoutOrder {
  order: Order;
  validatedItems: ValidatedCartItem[];
  totalCents: number;
}

export interface CheckoutConfirmation {
  orderId: string;
  status: OrderStatus;
  amountCents: number;
  paymentIntentId?: string;
}

export interface PaymentIntentResponse {
  clientSecret: string;
}

export interface PayPalOrderResponse {
  paypalOrderId: string;
}
