'use client';

import { useTranslations } from 'next-intl';

interface ServiceDemandTooltipProps {
  active?: boolean;
  payload?: Array<{
    payload?: { monthName: string; appointments: number };
  }>;
}

export function ServiceDemandTooltip({
  active,
  payload,
}: Readonly<ServiceDemandTooltipProps>) {
  const t = useTranslations('ServiceDemandTooltip');
  const demand = payload?.[0]?.payload;

  if (!active || !demand) return null;

  return (
    <div className="bg-background rounded-lg border p-2 shadow-sm">
      <p className="text-muted-foreground text-xs">{demand.monthName}</p>
      <p className="font-bold">
        {t('appointments', { count: demand.appointments })}
      </p>
    </div>
  );
}
