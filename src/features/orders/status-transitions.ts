import { isPaidWithoutStock } from './payment-state';
import type { Order } from './schema';
import type { OrderEditableStatus } from './validators';

export function getNextOrderStatuses(
  order: Pick<Order, 'status' | 'paymentMethod' | 'paidWithoutStockAt'>,
): OrderEditableStatus[] {
  if (order.status === 'PENDING')
    return order.paymentMethod === 'PHYSICAL' || isPaidWithoutStock(order)
      ? ['PAID', 'CANCELLED']
      : ['PAID'];
  if (order.status === 'PAID') return ['SHIPPED'];
  return [];
}
