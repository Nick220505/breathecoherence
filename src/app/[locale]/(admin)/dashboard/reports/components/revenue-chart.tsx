'use client';

import { useLocale, useTranslations } from 'next-intl';
import { Bar, BarChart, XAxis, YAxis } from 'recharts';

import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
} from '@/components/ui/chart';
import type {
  RevenueCategory,
  RevenueChartData,
  RevenueChartPoint,
} from '@/features/dashboard/types';
import { formatMonth, formatShortDay } from '@/lib/format-date';
import { formatMoney } from '@/lib/money';

interface RevenueChartProps {
  data: RevenueChartData;
  categories: RevenueCategory[];
}

const APPOINTMENTS_COLOR = 'var(--chart-1)';
const UNCATEGORIZED_COLOR = 'var(--chart-other)';
const CATEGORY_COLORS = [
  'var(--chart-2)',
  'var(--chart-3)',
  'var(--chart-4)',
  'var(--chart-5)',
  'var(--chart-6)',
];

export function RevenueChart({
  data: { granularity, points },
  categories,
}: Readonly<RevenueChartProps>) {
  const locale = useLocale();
  const t = useTranslations('RevenueChart');

  const chartData = points.map((point) => ({
    ...point,
    label:
      granularity === 'month'
        ? formatMonth(point.date, locale, 'short')
        : formatShortDay(point.date, locale),
  }));

  const groups = [
    {
      id: 'appointments',
      name: t('appointments'),
      color: APPOINTMENTS_COLOR,
      getCents: (point: RevenueChartPoint) => point.appointmentsCents,
    },
    ...categories.map(({ id, name }, index) => ({
      id,
      name,
      color: CATEGORY_COLORS[index] ?? UNCATEGORIZED_COLOR,
      getCents: (point: RevenueChartPoint) => point.categoryCents[id] ?? 0,
    })),
    {
      id: 'uncategorized',
      name: t('uncategorized'),
      color: UNCATEGORIZED_COLOR,
      getCents: (point: RevenueChartPoint) => point.uncategorizedCents,
    },
  ].filter(({ getCents }) => points.some((point) => getCents(point) > 0));

  if (groups.length === 0) {
    return (
      <p className="text-muted-foreground py-12 text-center text-sm">
        {t('noRevenue')}
      </p>
    );
  }

  return (
    <ChartContainer>
      <BarChart
        data={chartData}
        responsive
        style={{ width: '100%', height: 320 }}
      >
        <XAxis dataKey="label" tickLine={false} axisLine={false} />
        <YAxis
          width="auto"
          domain={[0, 'auto']}
          tickLine={false}
          axisLine={false}
          tickFormatter={(value) => formatMoney(value, locale)}
        />
        <ChartTooltip
          content={
            <ChartTooltipContent
              valueFormatter={({ value }) => formatMoney(Number(value), locale)}
            />
          }
        />
        <ChartLegend content={<ChartLegendContent />} />
        {groups.map(({ id, name, color, getCents }) => (
          <Bar
            key={id}
            dataKey={getCents}
            name={name}
            stackId="revenue"
            fill={color}
            stroke="var(--card)"
            maxBarSize={40}
          />
        ))}
      </BarChart>
    </ChartContainer>
  );
}
