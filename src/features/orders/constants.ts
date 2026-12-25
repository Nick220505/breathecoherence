import { orderStatusEnum, type OrderStatus } from './schema';

export const ORDER_STATUSES = orderStatusEnum.enumValues;
export const RESERVATION_DAYS = 7;
export const CONFIRMATION_RETRY_DAYS = 7;
export const CONFIRMATION_RETRY_DELAY_MINUTES = 15;

export const ORDER_STATUS_COLORS: Record<OrderStatus, string> = {
  PENDING: 'var(--status-pending-accent)',
  PAID: 'var(--status-paid-accent)',
  SHIPPED: 'var(--status-shipped-accent)',
  RETURNED: 'var(--status-returned-accent)',
  CANCELLED: 'var(--status-cancelled-accent)',
};
