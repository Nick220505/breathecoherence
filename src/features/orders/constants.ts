import { orderStatusEnum, type OrderStatus } from './schema';

export const ORDER_STATUSES = orderStatusEnum.enumValues;

export const ORDER_STATUS_COLORS: Record<OrderStatus, string> = {
  PENDING: 'var(--status-pending-accent)',
  PAID: 'var(--status-paid-accent)',
  SHIPPED: 'var(--status-shipped-accent)',
  RETURNED: 'var(--status-returned-accent)',
  CANCELLED: 'var(--status-cancelled-accent)',
};
