import type { Locale } from 'next-intl';

import type { AppointmentNotification } from '@/features/appointments/types';
import type { Product } from '@/features/products/schema';
import type { OrderRefund } from '@/features/refunds/types';

import type {
  Order,
  OrderItem,
  OrderStatus,
  PaymentMethod,
  ReturnRequest,
  ReturnRequestStatus,
  ReturnRequestType,
} from './schema';
import type { CreateReturnRequest } from './validators';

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

export interface CreateOrderInput extends DeliveryDetails {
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
}

export interface ConfirmationRetryRunResult {
  confirmationsSent: number;
  confirmationsFailed: number;
}

export interface OrderFilters {
  userId?: string;
  limit?: number;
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

export interface SalesReportRow {
  id: string;
  orderId: string;
  date: string;
  orderTotalCents: number;
  customerEmail: string | null;
  productId: string | null;
  productName: string;
  categoryId: string | null;
  quantity: number;
  returnedQuantity: number;
  subtotalCents: number;
  customBlendEssenceIds: string[] | null;
}

export type PaymentTransactionResult =
  'paid' | 'already-processed' | 'insufficient-stock';

export type OrderReturnRequest = Omit<
  ReturnRequest,
  'latestForOrderId' | 'supersededForOrderId'
> & {
  orderId: string;
};

export type ReturnRequestWithCustomer = OrderReturnRequest & {
  customerName: string | null;
  customerEmail: string;
};

export type ReturnRequestItem = Pick<
  OrderItem,
  'productId' | 'productName' | 'customBlendEssenceIds' | 'base' | 'quantity'
> & {
  returnRequestId: string;
};

export type RequestedItem = OrderItemSelection & { quantity: number };

export type LocalizedReturnRequest = OrderReturnRequest & {
  items: RequestedItem[];
};

export type ReturnableItem = OrderItemSelection & {
  orderItemId: string;
  availableQuantity: number;
};

export type OrderDetails = LocalizedOrder & {
  returnRequests: LocalizedReturnRequest[];
  refunds: OrderRefund[];
};

export type RefundableItem = Pick<OrderItem, 'priceCents' | 'quantity'> & {
  returnedUnits: number;
  requestedUnits: number;
};

export type RequestedRefundItem = RefundableItem & {
  returnRequestId: string;
  orderTotalCents: number;
};

export type ReviewedReturnRequest = OrderReturnRequest & {
  refundId: string | null;
};

export type ResolvedReturnRequest = OrderReturnRequest & {
  refund: OrderRefund | null;
};

export interface CancelledPayment {
  refundId: string | null;
}

export interface OrderReturns {
  requests: LocalizedReturnRequest[];
  refunds: OrderRefund[];
  returnableItems: ReturnableItem[];
}

export type CreateReturnRequestInput = CreateReturnRequest & {
  orderId: string;
  requesterId: string;
};

export type CreateReturnRequestResult =
  | { outcome: 'created'; returnRequest: OrderReturnRequest }
  | { outcome: 'not-allowed' | 'already-requested' | 'quantity-exceeded' };

export type UnfulfilledPayment = Pick<Order, 'id' | 'paidWithoutStockAt'> & {
  customerName: string | null;
  customerEmail: string;
};

export interface ReturnRequestNotification {
  id: string;
  type: 'RETURN_REQUEST';
  orderId: string;
  requestType: ReturnRequestType;
  items: RequestedItem[];
  status: ReturnRequestStatus;
  reason: string;
  refundCents: number | null;
  createdAt: string;
  customerName: string | null;
  customerEmail: string;
}

export interface OrderNotification {
  id: string;
  type: 'ORDER';
  orderId: string;
  status: Order['status'];
  isPaidWithoutStock: boolean;
  createdAt: string;
}

export interface UnfulfilledPaymentNotification {
  id: string;
  type: 'UNFULFILLED_PAYMENT';
  orderId: string;
  createdAt: string;
  customerName: string | null;
  customerEmail: string;
}

export type RefundNotification = Pick<
  OrderRefund,
  'id' | 'orderId' | 'amountCents' | 'provider' | 'status'
> & {
  type: 'REFUND';
  createdAt: string;
};

export interface LowStockNotification {
  id: string;
  type: 'LOW_STOCK';
  productId: string;
  productName: string;
  stock: number;
  minStock: number;
  createdAt: string;
}

export type Notification =
  | ReturnRequestNotification
  | OrderNotification
  | UnfulfilledPaymentNotification
  | RefundNotification
  | LowStockNotification
  | AppointmentNotification;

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
