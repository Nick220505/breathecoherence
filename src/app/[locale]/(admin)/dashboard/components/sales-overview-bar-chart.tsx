'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Bar, BarChart, XAxis, YAxis } from 'recharts';

import { Button } from '@/components/ui/button';
import {
  type ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from '@/components/ui/chart';
import type { SalesOverviewData } from '@/features/dashboard/types';
import { formatMonth, formatShortDay } from '@/lib/format-date';
import { formatMoney } from '@/lib/money';

interface SalesOverviewBarChartProps {
  data: SalesOverviewData[];
}

export function SalesOverviewBarChart({
  data,
}: Readonly<SalesOverviewBarChartProps>) {
  const locale = useLocale();
  const t = useTranslations('SalesOverviewBarChart');
  const [period, setPeriod] = useState<'week' | 'month' | 'year'>('week');
  const periodOptions = [
    { value: 'week', label: t('week') },
    { value: 'month', label: t('month') },
    { value: 'year', label: t('year') },
  ] as const;
  const periodDays = period === 'week' ? 7 : period === 'month' ? 30 : 366;
  const filteredData = data.slice(-periodDays);
  const chartData =
    period === 'year'
      ? Array.from(
          filteredData.reduce((monthlyData, day) => {
            const month = day.date.slice(0, 7);
            const monthData = monthlyData.get(month) ?? {
              month,
              revenue: 0,
              orders: 0,
            };
            monthData.revenue += day.revenueCents;
            monthData.orders += day.orders;
            monthlyData.set(month, monthData);
            return monthlyData;
          }, new Map<string, { month: string; revenue: number; orders: number }>()),
          ([month, values]) => ({
            ...values,
            date: formatMonth(month, locale, 'short'),
          }),
        )
      : filteredData.map((day) => ({
          date: formatShortDay(day.date, locale),
          revenue: day.revenueCents,
          orders: day.orders,
        }));
  const totalRevenueCents = filteredData.reduce(
    (total, day) => total + day.revenueCents,
    0,
  );
  const hasRevenue = totalRevenueCents > 0;
  const chartConfig = {
    revenue: { label: t('revenue'), color: 'var(--primary)' },
    orders: { label: t('orders') },
  } satisfies ChartConfig;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-muted-foreground text-sm">{t('productSales')}</p>
          <p className="font-heading text-3xl font-medium tabular-nums">
            {formatMoney(totalRevenueCents, locale)}
          </p>
        </div>
        <div className="flex gap-1" role="group" aria-label={t('period')}>
          {periodOptions.map((periodOption) => (
            <Button
              key={periodOption.value}
              type="button"
              size="sm"
              variant={period === periodOption.value ? 'secondary' : 'ghost'}
              aria-pressed={period === periodOption.value}
              onClick={() => setPeriod(periodOption.value)}
            >
              {periodOption.label}
            </Button>
          ))}
        </div>
      </div>
      <ChartContainer config={chartConfig} className="relative">
        <BarChart
          data={chartData}
          responsive
          style={{ width: '100%', height: 220 }}
        >
          <XAxis dataKey="date" tickLine={false} axisLine={false} />
          <YAxis
            width="auto"
            domain={[0, 'auto']}
            tickLine={false}
            axisLine={false}
            tickFormatter={(value) => formatMoney(value, locale)}
          />
          <ChartTooltip
            includeHidden
            content={
              <ChartTooltipContent
                hideIndicator
                valueFormatter={({ dataKey, value }) =>
                  dataKey === 'revenue'
                    ? formatMoney(Number(value), locale)
                    : value
                }
              />
            }
          />
          <Bar
            dataKey="revenue"
            fill="var(--color-revenue)"
            radius={[4, 4, 0, 0]}
            maxBarSize={40}
          />
          <Bar dataKey="orders" hide />
        </BarChart>
        {!hasRevenue && (
          <div className="bg-card text-muted-foreground absolute inset-0 flex items-center justify-center text-sm">
            {t('noSales')}
          </div>
        )}
      </ChartContainer>
    </div>
  );
}
