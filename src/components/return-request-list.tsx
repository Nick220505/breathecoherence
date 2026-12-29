import { useLocale, useTranslations } from 'next-intl';

import { OrderItemName } from '@/components/order-item-name';
import type { LocalizedReturnRequest } from '@/features/returns/types';
import { formatDate } from '@/lib/format-date';

interface ReturnRequestListProps {
  requests: LocalizedReturnRequest[];
}

export function ReturnRequestList({
  requests,
}: Readonly<ReturnRequestListProps>) {
  const t = useTranslations('ReturnRequestList');
  const locale = useLocale();

  return (
    <section className="space-y-3">
      <h2 className="font-semibold">{t('title')}</h2>
      {requests.map((request) => (
        <article
          key={request.id}
          className="bg-muted/40 space-y-2 rounded-md border p-4 text-sm"
        >
          <p className="font-medium">
            {t(`type.${request.type}`)}: {t(`status.${request.status}`)}
          </p>
          <p className="text-muted-foreground">
            {formatDate(request.createdAt, locale)}
          </p>
          <ul className="space-y-1">
            {request.items.map((item, index) => (
              <li key={index} className="flex gap-2">
                <span>{t('units', { quantity: item.quantity })}</span>
                <OrderItemName item={item} />
              </li>
            ))}
          </ul>
          <p className="wrap-anywhere whitespace-pre-wrap">{request.reason}</p>
        </article>
      ))}
    </section>
  );
}
