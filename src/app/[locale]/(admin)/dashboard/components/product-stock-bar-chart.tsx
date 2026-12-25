'use client';

import { useTranslations } from 'next-intl';
import { Bar, BarChart, XAxis, YAxis } from 'recharts';

import { StockStatusBadge } from '@/components/stock-status-badge';
import {
  type ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from '@/components/ui/chart';
import type { ProductStockData } from '@/features/dashboard/types';

interface ProductStockBarChartProps {
  data: ProductStockData[];
}

export function ProductStockBarChart({
  data,
}: Readonly<ProductStockBarChartProps>) {
  const t = useTranslations('ProductStockBarChart');
  const sortedData = [...data].sort((a, b) => a.stock - b.stock);
  const chartData = sortedData.slice(0, 8).map((product) => ({
    ...product,
    label:
      product.name.length > 15
        ? `${product.name.substring(0, 15)}...`
        : product.name,
  }));

  const chartConfig = {
    stock: { label: t('stock'), color: 'var(--primary)' },
  } satisfies ChartConfig;

  if (chartData.length === 0) {
    return (
      <div className="space-y-3">
        <p className="text-sm font-medium">{t('stockOverview')}</p>
        <div className="flex h-[200px] items-center justify-center">
          <p className="text-muted-foreground text-sm">
            {t('noProductsFound')}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <p className="text-sm font-medium">{t('stockOverview')}</p>
      <ChartContainer config={chartConfig}>
        <BarChart
          data={chartData}
          layout="vertical"
          responsive
          style={{ width: '100%', height: 280 }}
        >
          <XAxis type="number" tickLine={false} axisLine={false} />
          <YAxis
            type="category"
            dataKey="label"
            tickLine={false}
            axisLine={false}
            width={120}
            interval={0}
          />
          <ChartTooltip
            content={
              <ChartTooltipContent
                labelKey="name"
                hideIndicator
                valueFormatter={({ payload }) => {
                  const { stock, minStock }: ProductStockData = payload;
                  return <StockStatusBadge stock={stock} minStock={minStock} />;
                }}
              />
            }
          />
          <Bar
            dataKey="stock"
            fill="var(--color-stock)"
            radius={[0, 4, 4, 0]}
            maxBarSize={40}
          />
        </BarChart>
      </ChartContainer>
    </div>
  );
}
