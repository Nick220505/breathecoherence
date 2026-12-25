import { useLocale, useTranslations } from 'next-intl';

import type { OrderRefund } from '@/features/refunds/types';
import { formatDate } from '@/lib/format-date';
import { formatMoney } from '@/lib/money';

interface OrderRefundsProps {
  refunds: OrderRefund[];
}

export function OrderRefunds({ refunds }: Readonly<OrderRefundsProps>) {
  const t = useTranslations('OrderRefunds');
  const locale = useLocale();

  return (
    <section className="space-y-3">
      <h2 className="font-semibold">{t('title')}</h2>
      {refunds.map(({ id, amountCents, status, createdAt }) => (
        <article
          key={id}
          className="bg-muted/40 space-y-2 rounded-md border p-4 text-sm"
        >
          <p className="font-medium">{formatMoney(amountCents, locale)}</p>
          <p>{status === 'SUCCEEDED' ? t('sent') : t('inProgress')}</p>
          <p className="text-muted-foreground">
            {formatDate(createdAt, locale)}
          </p>
        </article>
      ))}
    </section>
  );
}
