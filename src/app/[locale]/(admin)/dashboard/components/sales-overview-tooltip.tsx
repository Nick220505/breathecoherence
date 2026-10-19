'use client';

import { useLocale, useTranslations } from 'next-intl';

import { formatMoney } from '@/lib/money';

interface SalesOverviewTooltipProps {
  active?: boolean;
  payload?: Array<{
    value?: number;
    payload?: {
      orders: number;
    };
  }>;
  label?: string;
}

export function SalesOverviewTooltip({
  active,
  payload,
  label,
}: Readonly<SalesOverviewTooltipProps>) {
  const t = useTranslations('SalesOverviewTooltip');
  const locale = useLocale();

  if (!active || !payload?.length) return null;

  return (
    <div className="bg-background rounded-lg border p-2 shadow-sm">
      <div className="flex flex-col space-y-1">
        <span className="text-muted-foreground text-[0.70rem] uppercase">
          {label}
        </span>
        <span className="font-bold">
          {t('revenue')}: {formatMoney(payload[0]?.value ?? 0, locale)}
        </span>
        <span className="font-bold">
          {t('orders')}: {payload[0]?.payload?.orders}
        </span>
      </div>
    </div>
  );
}
