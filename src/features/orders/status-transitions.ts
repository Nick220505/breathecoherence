import type { Order } from './schema';
import type { OrderEditableStatus } from './validators';

export function getNextOrderStatuses({
  status,
  paymentMethod,
}: Pick<Order, 'status' | 'paymentMethod'>): OrderEditableStatus[] {
  if (status === 'PENDING')
    return paymentMethod === 'PHYSICAL' ? ['PAID', 'CANCELLED'] : ['PAID'];
  if (status === 'PAID') return ['SHIPPED'];
  return [];
}
