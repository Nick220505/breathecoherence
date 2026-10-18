import type { Order, OrderStatus } from '@/features/orders/schema';
import type { ValidatedCartItem } from '@/features/products/types';

export interface CheckoutTotals {
  subtotal: number;
  tax: number;
  total: number;
  isTaxApplicable: boolean;
}

export interface PendingCheckoutOrder {
  order: Order;
  validatedItems: ValidatedCartItem[];
  total: number;
}

export interface CheckoutConfirmation {
  orderId: string;
  status: OrderStatus;
  amount: number;
  paymentIntentId?: string;
}

export interface PaymentIntentResponse {
  clientSecret: string;
}

export interface PayPalOrderResponse {
  paypalOrderId: string;
}
