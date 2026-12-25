'use client';

import { useTranslations } from 'next-intl';

import type { ProductStockData } from '@/features/dashboard/types';
import { getStockStatus } from '@/features/products/stock-status';
import { cn } from '@/lib/utils';

interface TooltipProps {
  active?: boolean;
  payload?: Array<{
    payload: ProductStockData;
  }>;
}

export function ProductStockTooltip({ active, payload }: TooltipProps) {
  const t = useTranslations('ProductStockTooltip');

  if (active && payload?.length) {
    const data = payload[0].payload;
    const stockStatus = getStockStatus(data);

    return (
      <div className="bg-background rounded-lg border p-3 shadow-sm">
        <div className="flex flex-col space-y-1">
          <span className="font-medium">{data.name}</span>
          <span className="text-muted-foreground text-sm">
            {t('stock', { stock: data.stock })}
          </span>
          <span
            className={cn(
              'text-xs font-medium',
              stockStatus === 'OUT_OF_STOCK' && 'text-destructive',
              stockStatus === 'LOW_STOCK' && 'text-warning-foreground',
              stockStatus === 'IN_STOCK' && 'text-success-foreground',
            )}
          >
            {stockStatus === 'OUT_OF_STOCK' && t('outOfStock')}
            {stockStatus === 'LOW_STOCK' && t('lowStock')}
            {stockStatus === 'IN_STOCK' && t('inStock')}
          </span>
        </div>
      </div>
    );
  }
  return null;
}
