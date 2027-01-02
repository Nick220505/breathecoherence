import { ShoppingCart } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

import { orderService } from '@/features/orders/service';

import { StatCard } from './stat-card';

export async function OrdersCard() {
  const t = await getTranslations('OrdersCard');
  const orderCount = await orderService.getCount();

  return (
    <StatCard label={t('ordersLabel')} value={orderCount} icon={ShoppingCart} />
  );
}
