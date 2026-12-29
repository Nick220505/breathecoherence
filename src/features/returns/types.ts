import type { OrderItem } from '@/features/orders/schema';
import type {
  LocalizedOrder,
  OrderItemSelection,
} from '@/features/orders/types';
import type { OrderRefund } from '@/features/refunds/types';

import type { ReturnRequest } from './schema';
import type { CreateReturnRequest } from './validators';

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

export type CustomerReturnRequest = ReturnRequestWithCustomer & {
  items: RequestedItem[];
};

export type PendingReturnRequest = CustomerReturnRequest & {
  refundCents: number | null;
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
