import type { OrderStatus } from './schema';
import type { OrderEditableStatus } from './validators';

export const ORDER_STATUS_TRANSITIONS: Record<
  OrderStatus,
  OrderEditableStatus[]
> = {
  PENDING: ['PAID'],
  PAID: ['SHIPPED'],
  SHIPPED: [],
  RETURNED: [],
};
