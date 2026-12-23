import { useTranslations } from 'next-intl';

import type { OrderItemSelection } from '@/features/orders/types';

interface OrderItemNameProps {
  item: OrderItemSelection;
}

export function OrderItemName({ item }: Readonly<OrderItemNameProps>) {
  const t = useTranslations('OrderItemName');

  return (
    <span className="wrap-break-word">
      {item.essenceNames
        ? t('customBlend', { essences: item.essenceNames.join(', ') })
        : item.productName}
      {item.base && (
        <span className="text-muted-foreground block text-sm font-normal">
          {t('baseLabel', { base: t(`base.${item.base}`) })}
        </span>
      )}
    </span>
  );
}
