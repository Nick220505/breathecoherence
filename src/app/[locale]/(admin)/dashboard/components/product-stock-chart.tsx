import { Package } from 'lucide-react';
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

  return (
    <Card>
      <AutoRefresh />
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-base font-medium">{t('title')}</CardTitle>
        <Package className="text-muted-foreground h-4 w-4" />
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-4 text-center">
            <div className="space-y-2">
              <p className="text-success-foreground text-sm font-medium">
                {t('inStock')}
              </p>
              <p className="text-2xl font-bold">{countByStatus('IN_STOCK')}</p>
            </div>
            <div className="space-y-2">
              <p className="text-warning-foreground text-sm font-medium">
                {t('lowStock')}
              </p>
              <p className="text-2xl font-bold">{countByStatus('LOW_STOCK')}</p>
            </div>
            <div className="space-y-2">
              <p className="text-destructive text-sm font-medium">
                {t('outOfStock')}
              </p>
              <p className="text-2xl font-bold">
                {countByStatus('OUT_OF_STOCK')}
              </p>
            </div>
          </div>

          <ProductStockBarChart data={stockData} />
        </div>
      </CardContent>
    </Card>
  );
}
