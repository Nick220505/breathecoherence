import { useTranslations } from 'next-intl';

import { Badge } from '@/components/ui/badge';
import type { Product } from '@/features/products/schema';
import { getStockStatus } from '@/features/products/stock-status';

type StockStatusBadgeProps = Pick<Product, 'stock' | 'minStock'>;

export function StockStatusBadge({
  stock,
  minStock,
}: Readonly<StockStatusBadgeProps>) {
  const t = useTranslations('StockStatusBadge');

  switch (getStockStatus({ stock, minStock })) {
    case 'OUT_OF_STOCK':
      return <Badge variant="destructive">{t('outOfStock')}</Badge>;
    case 'LOW_STOCK':
      return (
        <Badge
          variant="outline"
          className="bg-warning text-warning-foreground dark:bg-card border-transparent"
        >
          {t('lowStockWithCount', { count: stock })}
        </Badge>
      );
    case 'IN_STOCK':
      return (
        <Badge
          variant="outline"
          className="bg-success text-success-foreground border-transparent"
        >
          {t('inStockWithCount', { count: stock })}
        </Badge>
      );
  }
}
