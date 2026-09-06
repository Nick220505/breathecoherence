import { getTranslations } from 'next-intl/server';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

import { OrderTable } from './components/order-table';
import { orderService } from '@/features/orders/service';

export default async function OrdersPage() {
  const t = await getTranslations('OrdersPage');
  const orders = await orderService.getAll();

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>{t('title')}</CardTitle>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <OrderTable orders={orders} />
      </CardContent>
    </Card>
  );
}
