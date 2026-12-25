'use client';

import { useLocale, useTranslations } from 'next-intl';
import { Label, Pie, PieChart } from 'recharts';

import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from '@/components/ui/chart';
import type { OrderStatusData } from '@/features/dashboard/types';
import { ORDER_STATUS_COLORS } from '@/features/orders/constants';

interface OrderStatusPieChartProps {
  data: OrderStatusData[];
}

export function OrderStatusPieChart({
  data,
}: Readonly<OrderStatusPieChartProps>) {
  const t = useTranslations('OrderStatusPieChart');
  const locale = useLocale();
  const total = data.reduce((sum, item) => sum + item.count, 0);

  const percentFormatter = new Intl.NumberFormat(locale, {
    style: 'percent',
    maximumFractionDigits: 1,
  });

  const chartData = data.map((item) => ({
    ...item,
    percentage: percentFormatter.format(total > 0 ? item.count / total : 0),
    fill: `var(--color-${item.status})`,
  }));
  const chartConfig = Object.fromEntries(
    data.map(({ status }) => [
      status,
      {
        label: t(`status.${status.toLowerCase()}`),
        color: ORDER_STATUS_COLORS[status],
      },
    ]),
  );

  const dominantStatus =
    chartData.length > 0
      ? chartData.reduce((prev, current) =>
          current.count > prev.count ? current : prev,
        )
      : null;

  return (
    <ChartContainer config={chartConfig}>
      <PieChart responsive style={{ width: '100%', height: 300 }}>
        <Pie
          data={chartData}
          cx="50%"
          cy="50%"
          innerRadius={80}
          outerRadius={120}
          paddingAngle={2}
          dataKey="count"
        >
          {dominantStatus && (
            <Label
              content={({ viewBox }) => {
                if (viewBox && 'cx' in viewBox && 'cy' in viewBox) {
                  return (
                    <text
                      x={viewBox.cx}
                      y={viewBox.cy}
                      textAnchor="middle"
                      dominantBaseline="middle"
                    >
                      <tspan
                        x={viewBox.cx}
                        y={(viewBox.cy || 0) - 10}
                        className="fill-foreground text-lg font-bold"
                      >
                        {chartConfig[dominantStatus.status].label}
                      </tspan>
                      <tspan
                        x={viewBox.cx}
                        y={(viewBox.cy || 0) + 15}
                        className="fill-muted-foreground text-sm"
                      >
                        {t('orderCount', {
                          count: dominantStatus.count,
                          percentage: dominantStatus.percentage,
                        })}
                      </tspan>
                    </text>
                  );
                }
              }}
            />
          )}
        </Pie>
        <ChartTooltip
          content={
            <ChartTooltipContent
              nameKey="status"
              hideLabel
              valueFormatter={({ payload }) => {
                const { count, percentage }: (typeof chartData)[number] =
                  payload;
                return t('orderCount', { count, percentage });
              }}
            />
          }
        />
      </PieChart>
    </ChartContainer>
  );
}
