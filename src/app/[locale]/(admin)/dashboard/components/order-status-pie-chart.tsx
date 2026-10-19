'use client';

import { useLocale, useTranslations } from 'next-intl';
import {
  Cell,
  Label,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';

import type { OrderStatusData } from '@/features/dashboard/types';
import { ORDER_STATUS_COLORS } from '@/features/orders/constants';

import { OrderStatusTooltip } from './order-status-tooltip';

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
    fill: ORDER_STATUS_COLORS[item.status],
    translatedStatus: t(`status.${item.status.toLowerCase()}`),
  }));

  const dominantStatus =
    chartData.length > 0
      ? chartData.reduce((prev, current) =>
          current.count > prev.count ? current : prev,
        )
      : null;

  return (
    <ResponsiveContainer width="100%" height={300}>
      <PieChart>
        <Pie
          data={chartData}
          cx="50%"
          cy="50%"
          innerRadius={60}
          outerRadius={120}
          paddingAngle={2}
          dataKey="count"
        >
          {chartData.map((entry) => (
            <Cell key={`cell-${entry.status}`} fill={entry.fill} />
          ))}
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
                        {dominantStatus.translatedStatus}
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
        <Tooltip content={<OrderStatusTooltip />} />
      </PieChart>
    </ResponsiveContainer>
  );
}
