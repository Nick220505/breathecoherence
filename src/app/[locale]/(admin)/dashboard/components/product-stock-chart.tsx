import { getTranslations, getLocale } from 'next-intl/server';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { dashboardService } from '@/features/dashboard/service';
import { getStockStatus } from '@/features/products/stock-status';
import type { StockStatus } from '@/features/products/types';

import { AutoRefresh } from './auto-refresh';
import { ProductStockBarChart } from './product-stock-bar-chart';

export async function ProductStockChart() {
  const locale = await getLocale();
  const t = await getTranslations('ProductStockChart');
  const stockData = await dashboardService.getProductStockData(locale);

  const stockStatuses = stockData.map(getStockStatus);
  const countByStatus = (status: StockStatus) =>
    stockStatuses.filter((stockStatus) => stockStatus === status).length;
  const statusCounts = [
    { label: t('inStock'), count: countByStatus('IN_STOCK') },
    { label: t('lowStock'), count: countByStatus('LOW_STOCK') },
    { label: t('outOfStock'), count: countByStatus('OUT_OF_STOCK') },
  ];

  return (
    <Card>
      <AutoRefresh />
      <CardHeader>
        <CardTitle>
          <h2>{t('title')}</h2>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-6">
          <dl className="grid grid-cols-3 gap-4">
            {statusCounts.map(({ label, count }) => (
              <div key={label} className="flex flex-col-reverse">
                <dt className="text-muted-foreground text-sm">{label}</dt>
                <dd className="font-heading text-2xl font-medium tabular-nums">
                  {count}
                </dd>
              </div>
            ))}
          </dl>

          <ProductStockBarChart data={stockData} />
        </div>
      </CardContent>
    </Card>
  );
}
