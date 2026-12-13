'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import { Button } from '@/components/ui/button';
import type { SalesOverviewData } from '@/features/dashboard/types';
import { formatMoney } from '@/lib/money';

import { SalesOverviewTooltip } from './sales-overview-tooltip';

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
            date: new Date(`${month}-01T00:00:00Z`).toLocaleDateString(locale, {
              month: 'short',
              year: '2-digit',
              timeZone: 'UTC',
            }),
          }),
        )
      : filteredData.map((day) => ({
          date: new Date(`${day.date}T00:00:00Z`).toLocaleDateString(locale, {
            month: 'short',
            day: 'numeric',
            timeZone: 'UTC',
          }),
          revenue: day.revenueCents,
          orders: day.orders,
        }));
  const totalRevenueCents = filteredData.reduce(
    (total, day) => total + day.revenueCents,
    0,
  );
  const hasRevenue = totalRevenueCents > 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-muted-foreground text-sm font-medium">
            {t('totalRevenue')}
          </p>
          <p className="text-2xl font-bold">
            {formatMoney(totalRevenueCents, locale)}
          </p>
        </div>
        <div className="flex gap-2" role="group" aria-label={t('period')}>
          {periodOptions.map((periodOption) => (
            <Button
              key={periodOption.value}
              type="button"
              size="sm"
              variant={period === periodOption.value ? 'default' : 'outline'}
              aria-pressed={period === periodOption.value}
              onClick={() => setPeriod(periodOption.value)}
            >
              {periodOption.label}
            </Button>
          ))}
        </div>
      </div>
      <div className="relative">
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={chartData}>
            <XAxis
              dataKey="date"
              stroke="#888888"
              fontSize={12}
              tickLine={false}
              axisLine={false}
            />
            <YAxis
              domain={[0, 'auto']}
              stroke="#888888"
              fontSize={12}
              tickLine={false}
              axisLine={false}
              tickFormatter={(value) => formatMoney(value, locale)}
            />
            <Tooltip content={<SalesOverviewTooltip />} />
            <Bar
              dataKey="revenue"
              fill="hsl(var(--primary))"
              radius={[4, 4, 0, 0]}
            />
          </BarChart>
        </ResponsiveContainer>
        {!hasRevenue && (
          <div className="bg-background/85 text-muted-foreground absolute inset-0 flex items-center justify-center text-sm">
            {t('noSales')}
          </div>
        )}
      </div>
    </div>
  );
}
