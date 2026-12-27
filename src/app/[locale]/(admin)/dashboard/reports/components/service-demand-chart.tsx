'use client';

import { useLocale, useTranslations } from 'next-intl';
import { Bar, BarChart, LabelList, XAxis, YAxis } from 'recharts';

import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from '@/components/ui/chart';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import type { MonthlyServiceDemand } from '@/features/dashboard/types';
import { formatMonth } from '@/lib/format-date';

interface ServiceDemandChartProps {
  data: MonthlyServiceDemand[];
}

export function ServiceDemandChart({
  data,
}: Readonly<ServiceDemandChartProps>) {
  const locale = useLocale();
  const t = useTranslations('ServiceDemandChart');
  const highestDemand = Math.max(
    0,
    ...data.map(({ appointments }) => appointments),
  );

  const chartData = data.map(({ month, appointments }) => {
    const isHighest = appointments > 0 && appointments === highestDemand;
    return {
      month,
      appointments,
      label: formatMonth(month, locale, 'short'),
      monthName: formatMonth(month, locale),
      highestValue: isHighest ? appointments : undefined,
      fill: isHighest
        ? 'var(--primary)'
        : 'color-mix(in oklab, var(--primary) 40%, transparent)',
    };
  });
  const highestMonths = chartData
    .filter(({ highestValue }) => highestValue)
    .map(({ monthName }) => monthName);

  if (highestMonths.length === 0) {
    return (
      <p className="text-muted-foreground py-12 text-center text-sm">
        {t('noAppointments')}
      </p>
    );
  }

  return (
    <div className="relative space-y-4">
      <p className="font-medium">
        {t('highestDemand', {
          count: highestMonths.length,
          months: new Intl.ListFormat(locale).format(highestMonths),
          appointments: highestDemand,
        })}
      </p>
      <ChartContainer
        config={{ appointments: { label: t('appointments') } }}
        role="img"
        aria-label={t('chartLabel')}
      >
        <BarChart
          data={chartData}
          responsive
          accessibilityLayer={false}
          margin={{ top: 24 }}
          style={{ width: '100%', height: 280 }}
        >
          <XAxis dataKey="label" tickLine={false} axisLine={false} />
          <YAxis
            width="auto"
            allowDecimals={false}
            domain={[0, 'auto']}
            tickLine={false}
            axisLine={false}
          />
          <ChartTooltip
            content={<ChartTooltipContent labelKey="monthName" hideIndicator />}
          />
          <Bar dataKey="appointments" maxBarSize={40} radius={[4, 4, 0, 0]}>
            <LabelList
              dataKey="highestValue"
              position="top"
              className="text-sm font-medium"
            />
          </Bar>
        </BarChart>
      </ChartContainer>
      <div className="sr-only">
        <Table aria-label={t('chartLabel')}>
          <TableHeader>
            <TableRow>
              <TableHead>{t('month')}</TableHead>
              <TableHead>{t('appointments')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {chartData.map(({ month, monthName, appointments }) => (
              <TableRow key={month}>
                <TableCell>{monthName}</TableCell>
                <TableCell>{appointments}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
