import type { AppointmentNotification } from '@/features/appointments/types';
import type { Product } from '@/features/products/schema';

import type {
  Order,
  OrderItem,
  OrderStatus,
  ReturnRequest,
  ReturnRequestStatus,
} from './schema';

export type OrderWithUser = Pick<
  Order,
  'id' | 'totalCents' | 'status' | 'createdAt'
> & {
  user: string | null;
  itemCount: number;
};

export type OrderItemWithProduct = OrderItem & {
  product: Pick<
    Product,
    'id' | 'name' | 'description' | 'priceCents' | 'imageBase64' | 'categoryId'
  > | null;
};

export type OrderWithItemsAndProducts = Order & {
  items: OrderItemWithProduct[];
};

export interface CreateOrderItem {
  productId: string | null;
  productName: string;
  productDescription: string | null;
  productImageBase64: string | null;
  customBlendEssenceIds: string[] | null;
  quantity: number;
  priceCents: number;
}

export interface CreateOrderInput {
  userId: string;
  status: Extract<OrderStatus, 'PENDING' | 'PAID'>;
  totalCents: number;
  items: CreateOrderItem[];
}

export interface OrderFilters {
  userId?: string;
  limit?: number;
}

export interface OrderDateRange {
  startDate: Date;
  endDate: Date;
}

export interface OrderStatusCount {
  status: OrderStatus;
  count: number;
}

export interface DailyOrderTotal {
  date: string;
  revenueCents: number;
  orders: number;
}

export interface SalesReportRow {
  orderId: string;
  createdAt: Date;
  customerEmail: string | null;
  productName: string;
  categoryName: string | null;
  quantity: number;
  priceCents: number;
  subtotalCents: number;
  customBlendEssenceIds: string[] | null;
}

export type PaymentTransactionResult =
  'paid' | 'already-processed' | 'insufficient-stock';

export interface ReturnRequestNotification {
  id: string;
  type: 'RETURN_REQUEST';
  orderId: string;
  status: ReturnRequestStatus;
  reason: string;
  createdAt: string;
  customerName: string | null;
  customerEmail: string;
}

export interface OrderNotification {
  id: string;
  type: 'ORDER';
  orderId: string;
  status: Order['status'];
  createdAt: string;
}

export interface LowStockNotification {
  id: string;
  type: 'LOW_STOCK';
  productId: string;
  productName: string;
  stock: number;
  createdAt: string;
}

export type Notification =
  | ReturnRequestNotification
  | OrderNotification
  | LowStockNotification
  | AppointmentNotification;

export type ReturnRequestWithCustomer = ReturnRequest & {
  customerName: string | null;
  customerEmail: string;
};
export type EmailOrderItem = {
  name: string;
  priceCents: number;
  quantity: number;
};

export type ShippingAddress = {
  address: string;
  city: string;
  state: string;
  zipCode: string;
};

export type OrderConfirmationEmailData = {
  orderId: string;
  customerName: string;
  customerEmail: string;
  items: EmailOrderItem[];
  totalCents: number;
  shippingAddress?: ShippingAddress;
};
