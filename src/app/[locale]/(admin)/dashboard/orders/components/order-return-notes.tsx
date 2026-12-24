import { useTranslations } from 'next-intl';

import type { OrderWithUser } from '@/features/orders/types';

interface OrderReturnNotesProps {
  order: Pick<
    OrderWithUser,
    'returnedUnits' | 'exchangedUnits' | 'hasOpenReturnRequest'
  >;
}

export function OrderReturnNotes({
  order: { returnedUnits, exchangedUnits, hasOpenReturnRequest },
}: Readonly<OrderReturnNotesProps>) {
  const t = useTranslations('OrderReturnNotes');

  return (
    <div className="text-muted-foreground text-xs">
      {returnedUnits > 0 && <p>{t('returnedUnits', { returnedUnits })}</p>}
      {exchangedUnits > 0 && <p>{t('exchangedUnits', { exchangedUnits })}</p>}
      {hasOpenReturnRequest && <p>{t('openRequest')}</p>}
    </div>
  );
}
