'use client';

import { useTranslations } from 'next-intl';
import { Bar, BarChart, Tooltip, XAxis, YAxis } from 'recharts';

import type { ProductStockData } from '@/features/dashboard/types';

import { ProductStockTooltip } from './product-stock-tooltip';

interface ProductStockBarChartProps {
  data: ProductStockData[];
}

export function ProductStockBarChart({
  data,
}: Readonly<ProductStockBarChartProps>) {
  const t = useTranslations('ProductStockBarChart');
  const sortedData = [...data].sort((a, b) => a.stock - b.stock);
  const chartData = sortedData.slice(0, 8).map((product) => ({
    id: product.id,
    name:
      product.name.length > 15
        ? `${product.name.substring(0, 15)}...`
        : product.name,
    stock: product.stock,
    minStock: product.minStock,
  }));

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
      <BarChart
        data={chartData}
        layout="vertical"
        responsive
        style={{ width: '100%', height: 200 }}
      >
        <XAxis
          type="number"
          stroke="#888888"
          fontSize={12}
          tickLine={false}
          axisLine={false}
        />
        <YAxis
          type="category"
          dataKey="name"
          stroke="#888888"
          fontSize={12}
          tickLine={false}
          axisLine={false}
          width={120}
        />
        <Tooltip content={<ProductStockTooltip />} />
        <Bar
          dataKey="stock"
          fill="hsl(var(--primary))"
          radius={[0, 4, 4, 0]}
          maxBarSize={40}
        />
      </BarChart>
    </div>
  );
}
