'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import {
  Bar,
  BarChart,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import { Button } from '@/components/ui/button';
import type { DailyRevenueData } from '@/features/dashboard/types';
import { formatMoney } from '@/lib/money';

interface RevenueChartProps {
  data: DailyRevenueData[];
}

export function RevenueChart({ data }: Readonly<RevenueChartProps>) {
  const locale = useLocale();
  const t = useTranslations('RevenueChart');
  const [period, setPeriod] = useState<'week' | 'month' | 'year'>('year');
  const periodOptions = [
    { value: 'week', label: t('week') },
    { value: 'month', label: t('month') },
    { value: 'year', label: t('year') },
  ] as const;
  const periodDays = period === 'week' ? 7 : period === 'month' ? 30 : 366;
  const selectedData = data.slice(-periodDays);
  const chartData =
    period === 'year'
      ? Array.from(
          selectedData.reduce((monthlyData, day) => {
            const month = day.date.slice(0, 7);
            const monthlyValues = monthlyData.get(month) ?? {
              month,
              essences: 0,
              geometry: 0,
              appointments: 0,
            };
            monthlyValues.essences += day.essencesCents;
            monthlyValues.geometry += day.geometryCents;
            monthlyValues.appointments += day.appointmentsCents;
            monthlyData.set(month, monthlyValues);
            return monthlyData;
          }, new Map<string, { month: string; essences: number; geometry: number; appointments: number }>()),
          ([month, values]) => ({
            ...values,
            label: new Date(`${month}-01T00:00:00Z`).toLocaleDateString(
              locale,
              { month: 'short', year: '2-digit', timeZone: 'UTC' },
            ),
          }),
        )
      : selectedData.map((day) => ({
          label: new Date(`${day.date}T00:00:00Z`).toLocaleDateString(locale, {
            month: 'short',
            day: 'numeric',
            timeZone: 'UTC',
          }),
          essences: day.essencesCents,
          geometry: day.geometryCents,
          appointments: day.appointmentsCents,
        }));
  const hasRevenue = selectedData.some(
    (day) => day.essencesCents + day.geometryCents + day.appointmentsCents > 0,
  );

  return (
    <div className="space-y-4">
      <div
        className="flex justify-end gap-2"
        role="group"
        aria-label={t('period')}
      >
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
      <div className="relative h-[320px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData}>
            <XAxis dataKey="label" tickLine={false} axisLine={false} />
            <YAxis
              domain={[0, 'auto']}
              tickLine={false}
              axisLine={false}
              tickFormatter={(value) => formatMoney(value, locale)}
            />
            <Tooltip
              formatter={(value) =>
                formatMoney(typeof value === 'number' ? value : 0, locale)
              }
            />
            <Legend
              formatter={(value) =>
                value === 'essences'
                  ? t('essences')
                  : value === 'geometry'
                    ? t('geometry')
                    : t('appointments')
              }
            />
            <Bar dataKey="essences" stackId="revenue" fill="#10b981" />
            <Bar dataKey="geometry" stackId="revenue" fill="#8b5cf6" />
            <Bar dataKey="appointments" stackId="revenue" fill="#f59e0b" />
          </BarChart>
        </ResponsiveContainer>
        {!hasRevenue && (
          <div className="bg-background/85 text-muted-foreground absolute inset-0 flex items-center justify-center text-sm">
            {t('noRevenue')}
          </div>
        )}
      </div>
    </div>
  );
}
