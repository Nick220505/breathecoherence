import { PieChart } from 'lucide-react';
import { getLocale, getTranslations } from 'next-intl/server';

import { OrderStatusBadge } from '@/components/order-status-badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { dashboardService } from '@/features/dashboard/service';
import { ORDER_STATUS_COLORS } from '@/features/orders/constants';

import { OrderStatusPieChart } from './order-status-pie-chart';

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
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-base font-medium">{t('title')}</CardTitle>
        <PieChart className="text-muted-foreground h-4 w-4" />
      </CardHeader>
      <CardContent>
        <div className="space-y-6">
          {total === 0 ? (
            <p className="text-muted-foreground py-8 text-center text-sm">
              {t('noOrders')}
            </p>
          ) : (
            <OrderStatusPieChart data={statusData} />
          )}

          <div className="space-y-3">
            {statusData.map((status) => {
              const percentage = percentFormatter.format(
                total > 0 ? status.count / total : 0,
              );

              return (
                <div
                  key={status.status}
                  className="flex items-center justify-between"
                >
                  <div className="flex items-center space-x-2">
                    <div
                      className="h-3 w-3 rounded-full"
                      style={{
                        backgroundColor: ORDER_STATUS_COLORS[status.status],
                      }}
                    />
                    <OrderStatusBadge status={status.status} />
                  </div>
                  <div className="flex items-center space-x-2">
                    <span className="text-sm font-medium">{status.count}</span>
                    <span className="text-muted-foreground text-sm">
                      ({percentage})
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
