import { useTranslations } from 'next-intl';

import { OrderStatusBadge } from '@/components/order-status-badge';
import { Badge } from '@/components/ui/badge';
import {
  isPaidWithoutStock,
  isPaymentIncomplete,
} from '@/features/orders/payment-state';
import type { Order } from '@/features/orders/schema';

interface OrderStateBadgeProps {
  order: Pick<Order, 'status' | 'paymentMethod' | 'paidWithoutStockAt'>;
}

export function OrderStateBadge({ order }: Readonly<OrderStateBadgeProps>) {
  const t = useTranslations('OrderStateBadge');

  if (isPaidWithoutStock(order)) {
    return <Badge variant="destructive">{t('paidWithoutStock')}</Badge>;
  }
  if (isPaymentIncomplete(order)) {
    return <Badge variant="outline">{t('paymentIncomplete')}</Badge>;
  }
  return <OrderStatusBadge status={order.status} />;
}
