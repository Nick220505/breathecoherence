import type { Order, OrderItem, OrderStatus } from '@/features/orders/schema';
import type { CreateOrderInput } from '@/features/orders/types';
import type { CartItemInput } from '@/features/products/types';
import type { SalesTax } from '@/features/taxes/types';

export interface CheckoutTotals {
  subtotalCents: number;
  taxCents: number | null;
  totalCents: number;
}

export interface CheckoutTotalsInput {
  subtotalCents: number;
  isStorePickup: boolean;
  shippingState: string;
  floridaDeliveryTaxCents: number | null;
}

export interface TaxQuote {
  taxCents: number;
}

export type CheckoutOrderInput = Omit<
  CreateOrderInput,
  'items' | keyof SalesTax
> & {
  items: CartItemInput[];
};

export interface OrderReceipt {
  orderId: string;
  status: OrderStatus;
  subtotalCents: number;
  taxCents: number;
  totalCents: number;
  isConfirmationEmailSent: boolean;
}

export type ReceiptOrder = Pick<
  Order,
  'id' | 'status' | 'totalCents' | 'confirmationEmailSentAt'
> & {
  items: Pick<OrderItem, 'priceCents' | 'quantity'>[];
};

export interface CheckoutConfirmation {
  orderId: string;
  status: OrderStatus;
  amountCents: number;
}

export interface PaymentIntentResponse {
  clientSecret: string;
  orderId: string;
}

export interface PayPalOrderResponse {
  paypalOrderId: string;
}
