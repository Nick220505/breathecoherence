import type { OrderStatus } from './schema';

export const ORDER_STATUSES = [
  'PENDING',
  'PAID',
  'SHIPPED',
  'RETURNED',
  'CANCELLED',
] as const;
export const RESERVATION_DAYS = 7;
export const ABANDONED_ORDER_HOURS = 24;
export const MAX_ABANDONED_ORDERS_PER_RUN = 100;
export const MAX_OPEN_RESERVATIONS = 3;
export const MAX_RESERVED_UNITS = 20;
export const MAX_CHECKOUT_LINES = 50;
export const CONFIRMATION_RETRY_DAYS = 7;
export const CONFIRMATION_RETRY_DELAY_MINUTES = 15;

export const ORDER_STATUS_COLORS: Record<OrderStatus, string> = {
  PENDING: 'var(--status-pending-accent)',
  PAID: 'var(--status-paid-accent)',
  SHIPPED: 'var(--status-shipped-accent)',
  RETURNED: 'var(--status-returned-accent)',
  CANCELLED: 'var(--status-cancelled-accent)',
};
