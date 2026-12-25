import { useLocale, useTranslations } from 'next-intl';

import { buttonVariants } from '@/components/ui/button';
import type { RefundNotification } from '@/features/notifications/types';
import { Link } from '@/i18n/navigation';
import { formatDate } from '@/lib/format-date';
import { formatMoney } from '@/lib/money';
import { cn } from '@/lib/utils';

interface RefundNoticeProps {
  notification: RefundNotification;
  onNavigate: () => void;
}

export function RefundNotice({
  notification,
  onNavigate,
}: Readonly<RefundNoticeProps>) {
  const t = useTranslations('RefundNotice');
  const locale = useLocale();
  const amount = formatMoney(notification.amountCents, locale);
  const id = notification.orderId.slice(0, 8);

  return (
    <>
      <div>
        <p className="text-sm font-medium">
          {notification.provider
            ? t('unfinishedRefund', { amount, id })
            : t('refundByHand', { amount, id })}
        </p>
        <p className="text-muted-foreground mt-1 text-xs">
          {formatDate(notification.createdAt, locale)}
        </p>
      </div>
      <Link
        href="/dashboard/orders"
        onClick={onNavigate}
        className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
      >
        {t('viewOrders')}
      </Link>
    </>
  );
}
