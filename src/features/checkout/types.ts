import type { Order, OrderStatus } from '@/features/orders/schema';
import type { CreateOrderInput } from '@/features/orders/types';
import type {
  CartItemInput,
  ValidatedCartItem,
} from '@/features/products/types';

export interface CheckoutTotals {
  subtotalCents: number;
  taxCents: number;
  totalCents: number;
  isTaxApplicable: boolean;
}

export type CheckoutOrderInput = Omit<
  CreateOrderInput,
  'items' | 'totalCents'
> & {
  items: CartItemInput[];
};

export interface CheckoutOrder {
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
  orderId: string;
}

export interface PayPalOrderResponse {
  paypalOrderId: string;
}
