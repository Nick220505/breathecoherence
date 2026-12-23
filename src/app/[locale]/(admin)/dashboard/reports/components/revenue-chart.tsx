'use client';

import { useLocale, useTranslations } from 'next-intl';
import { Bar, BarChart, Legend, Tooltip, XAxis, YAxis } from 'recharts';

import type {
  RevenueCategory,
  RevenueChartData,
  RevenueChartPoint,
} from '@/features/dashboard/types';
import { formatMoney } from '@/lib/money';

interface RevenueChartProps {
  data: RevenueChartData;
  categories: RevenueCategory[];
}

const APPOINTMENTS_COLOR = '#d97706';
const UNCATEGORIZED_COLOR = '#9ca3af';
const CATEGORY_COLORS = ['#10b981', '#8b5cf6', '#ec4899', '#0284c7', '#ef4444'];

export function RevenueChart({
  data: { granularity, points },
  categories,
}: Readonly<RevenueChartProps>) {
  const locale = useLocale();
  const t = useTranslations('RevenueChart');

  const chartData = points.map((point) => ({
    ...point,
    label: new Date(
      `${granularity === 'month' ? `${point.date}-01` : point.date}T00:00:00Z`,
    ).toLocaleDateString(locale, {
      month: 'short',
      ...(granularity === 'month' ? { year: '2-digit' } : { day: 'numeric' }),
      timeZone: 'UTC',
    }),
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
    <BarChart
      data={chartData}
      responsive
      style={{ width: '100%', height: 320 }}
    >
      <XAxis dataKey="label" fontSize={12} tickLine={false} axisLine={false} />
      <YAxis
        width="auto"
        domain={[0, 'auto']}
        fontSize={12}
        tickLine={false}
        axisLine={false}
        tickFormatter={(value) => formatMoney(value, locale)}
      />
      <Tooltip
        contentStyle={{
          backgroundColor: 'hsl(var(--background))',
          borderColor: 'hsl(var(--border))',
          borderRadius: 'var(--radius)',
        }}
        itemStyle={{ color: 'hsl(var(--foreground))' }}
        cursor={{ fill: 'hsl(var(--muted) / 0.5)' }}
        formatter={(value) =>
          formatMoney(typeof value === 'number' ? value : 0, locale)
        }
      />
      <Legend
        formatter={(name) => <span className="text-foreground">{name}</span>}
      />
      {groups.map(({ id, name, color, getCents }) => (
        <Bar
          key={id}
          dataKey={getCents}
          name={name}
          stackId="revenue"
          fill={color}
          stroke="hsl(var(--card))"
          maxBarSize={40}
        />
      ))}
    </BarChart>
  );
}
