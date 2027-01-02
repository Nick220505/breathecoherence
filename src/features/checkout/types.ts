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

export interface PaymentIntentResponse {
  clientSecret: string;
  orderId: string;
}

export interface PayPalOrderResponse {
  paypalOrderId: string;
}
