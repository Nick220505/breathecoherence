import { useTranslations } from 'next-intl';

import type { OrderItemSelection } from '@/features/orders/types';
import { cn } from '@/lib/utils';

interface OrderItemNameProps {
  item: OrderItemSelection;
  isInline?: boolean;
}

export function OrderItemName({
  item,
  isInline = false,
}: Readonly<OrderItemNameProps>) {
  const t = useTranslations('OrderItemName');

  return (
    <span className="wrap-break-word">
      {item.essenceNames
        ? t('customBlend', { essences: item.essenceNames.join(', ') })
        : item.productName}
      {item.base && (
        <span
          className={cn(
            'text-muted-foreground text-sm font-normal',
            !isInline && 'block',
          )}
        >
          {isInline && ' · '}
          {t('baseLabel', { base: t(`base.${item.base}`) })}
        </span>
      )}
    </span>
  );
}
