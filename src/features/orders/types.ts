import type { Locale } from 'next-intl';

import type { Product } from '@/features/products/schema';
import type { SalesTax } from '@/features/taxes/types';

import type { Order, OrderItem, OrderStatus, PaymentMethod } from './schema';

export type OrderWithUser = Pick<
  Order,
  | 'id'
  | 'totalCents'
  | 'status'
  | 'paymentMethod'
  | 'paidWithoutStockAt'
  | 'createdAt'
> & {
  user: string | null;
  itemCount: number;
  returnedUnits: number;
  exchangedUnits: number;
  hasOpenReturnRequest: boolean;
};

export type OrderItemWithProduct = OrderItem & {
  product: Pick<
    Product,
    'id' | 'name' | 'description' | 'priceCents' | 'imageUrl' | 'categoryId'
  > | null;
};

export type OrderWithItemsAndProducts = Order & {
  items: OrderItemWithProduct[];
};

export type LocalizedOrderItem = OrderItemWithProduct & {
  essenceNames: string[] | null;
};

export type LocalizedOrder = Order & {
  items: LocalizedOrderItem[];
};

export type OrderItemSelection = Pick<
  LocalizedOrderItem,
  'productName' | 'essenceNames' | 'base'
>;

export interface CreateOrderItem {
  productId: string | null;
  productName: string;
  productDescription: string | null;
  productImageBase64: string | null;
  customBlendEssenceIds: string[] | null;
  base: OrderItem['base'];
  quantity: number;
  priceCents: number;
  taxCents: number;
}

export interface DeliveryDetails {
  customerName: string;
  customerEmail: string;
  shippingAddress: string;
  shippingCity: string;
  shippingState: string;
  shippingZipCode: string;
  notes: string | null;
}

export interface CreateOrderInput extends DeliveryDetails, SalesTax {
  userId: string;
  paymentMethod: PaymentMethod;
  totalCents: number;
  items: CreateOrderItem[];
}

export type OrderInsertInput = CreateOrderInput & Pick<Order, 'reservedUntil'>;

export interface OrderCreationPeriod {
  createdAfter: Date;
  createdBefore: Date;
}

export interface ReservationExpiryRunResult {
  cancelledOrders: number;
  failedOrders: number;
}

export type AbandonedOrder = Pick<
  Order,
  'id' | 'paymentMethod' | 'paypalOrderId' | 'createdAt'
>;

export interface UnpaidOrdersRunResult {
  recoveredOrders: number;
  cancelledOrders: number;
  failedOrders: number;
}

export interface ConfirmationRetryRunResult {
  confirmationsSent: number;
  confirmationsFailed: number;
}

export interface OrderFilters {
  userId?: string;
  limit?: number;
  offset?: number;
  excludeUnpaid?: boolean;
}

export interface OrderDateRange {
  startDate: string;
  endDate: string;
}

export interface OrderStatusCount {
  status: OrderStatus;
  count: number;
}

/** An order line without its returned units, and the tax that was charged for the rest. */
export interface SalesReportRow {
  id: string;
  orderId: string;
  orderedAt: Date;
  date: string;
  customerEmail: string | null;
  productId: string | null;
  productName: string;
  categoryId: string | null;
  customBlendEssenceIds: string[] | null;
  quantity: number;
  subtotalCents: number;
  taxCents: number;
}

export interface DailySales {
  date: string;
  revenueCents: number;
  orders: number;
}

export type PaymentTransactionResult =
  'paid' | 'already-processed' | 'insufficient-stock';

export interface CancelledPayment {
  refundId: string | null;
}

export type UnfulfilledPayment = Pick<Order, 'id' | 'paidWithoutStockAt'> & {
  customerName: string | null;
  customerEmail: string;
};

export type EmailOrderItem = Pick<
  LocalizedOrderItem,
  'productName' | 'essenceNames' | 'base' | 'priceCents' | 'quantity'
>;

export type ShippingAddress = {
  address: string;
  city: string;
  state: string;
  zipCode: string;
};

export type OrderConfirmationEmailData = {
  orderId: string;
  customerName?: string;
  customerEmail: string;
  shippingAddress?: ShippingAddress;
  locale: Locale;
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
