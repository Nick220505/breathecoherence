'use client';

import { useTranslations } from 'next-intl';

interface OrderStatusTooltipProps {
  active?: boolean;
  payload?: Array<{
    payload: {
      status: string;
      count: number;
      percentage: string;
      fill: string;
      translatedStatus: string;
    };
  }>;
}

export function OrderStatusTooltip({
  active,
  payload,
}: Readonly<OrderStatusTooltipProps>) {
  const t = useTranslations('OrderStatusTooltip');

  if (!active || !payload?.length) return null;

  const statusSlice = payload[0].payload;

  return (
    <div className="bg-background rounded-lg border p-3 shadow-sm">
      <div className="flex items-center space-x-2">
        <div
          className="h-3 w-3 rounded-full"
          style={{ backgroundColor: statusSlice.fill }}
        />
        <div className="flex flex-col">
          <span className="font-medium">{statusSlice.translatedStatus}</span>
          <span className="text-muted-foreground text-sm">
            {t('orderCount', {
              count: statusSlice.count,
              percentage: statusSlice.percentage,
            })}
          </span>
        </div>
      </div>
    </div>
  );
}
