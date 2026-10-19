'use client';

import { useLocale } from 'next-intl';
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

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
  const chartData = data
    .map((day) => ({
      date: new Date(day.date).toLocaleDateString(locale, {
        month: 'short',
        day: 'numeric',
      }),
      revenue: day.revenueCents,
      orders: day.orders,
    }))
    .reverse();

  return (
    <ResponsiveContainer width="100%" height={200}>
      <BarChart data={chartData}>
        <XAxis
          dataKey="date"
          stroke="#888888"
          fontSize={12}
          tickLine={false}
          axisLine={false}
        />
        <YAxis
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
  );
}
