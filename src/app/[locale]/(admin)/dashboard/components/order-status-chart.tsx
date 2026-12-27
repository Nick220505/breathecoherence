import { getLocale, getTranslations } from 'next-intl/server';

import { OrderStatusBadge } from '@/components/order-status-badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { dashboardService } from '@/features/dashboard/service';
import { ORDER_STATUS_COLORS } from '@/features/orders/constants';

export async function OrderStatusChart() {
  const t = await getTranslations('OrderStatusChart');
  const locale = await getLocale();
  const statusData = await dashboardService.getOrderStatusData();

  const total = statusData.reduce((sum, item) => sum + item.count, 0);

  const percentFormatter = new Intl.NumberFormat(locale, {
    style: 'percent',
    maximumFractionDigits: 1,
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>{t('title')}</h2>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {total === 0 ? (
          <p className="text-muted-foreground py-8 text-center text-sm">
            {t('noOrders')}
          </p>
        ) : (
          <ul className="space-y-5">
            {statusData.map(({ status, count }) => {
              const percentage = percentFormatter.format(count / total);

              return (
                <li key={status} className="space-y-2">
                  <div className="flex items-center justify-between gap-4 text-sm">
                    <OrderStatusBadge status={status} />
                    <p className="tabular-nums">
                      <span className="font-medium">{count}</span>{' '}
                      <span className="text-muted-foreground">
                        ({percentage})
                      </span>
                    </p>
                  </div>
                  <div className="bg-muted h-2 overflow-hidden rounded-full">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${(count / total) * 100}%`,
                        backgroundColor: ORDER_STATUS_COLORS[status],
                      }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
