import type { AppointmentNotification } from '@/features/appointments/types';
import type {
  Order,
  ReturnRequestStatus,
  ReturnRequestType,
} from '@/features/orders/schema';
import type { RequestedItem } from '@/features/orders/types';
import type { OrderRefund } from '@/features/refunds/types';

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
