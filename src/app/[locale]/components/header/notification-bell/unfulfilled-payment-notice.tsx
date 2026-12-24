import { useLocale, useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import type { UnfulfilledPaymentNotification } from '@/features/notifications/types';
import { Link } from '@/i18n/navigation';
import { formatDate } from '@/lib/format-date';

interface UnfulfilledPaymentNoticeProps {
  notification: UnfulfilledPaymentNotification;
  onNavigate: () => void;
}

export function UnfulfilledPaymentNotice({
  notification,
  onNavigate,
}: Readonly<UnfulfilledPaymentNoticeProps>) {
  const t = useTranslations('UnfulfilledPaymentNotice');
  const locale = useLocale();

  return (
    <>
      <div>
        <p className="text-sm font-medium">
          {t('unfulfilledPayment', {
            customer: notification.customerName ?? notification.customerEmail,
            id: notification.orderId.slice(0, 8),
          })}
        </p>
        <p className="text-muted-foreground mt-1 text-xs">
          {formatDate(notification.createdAt, locale)}
        </p>
      </div>
      <Button variant="outline" size="sm" asChild>
        <Link href="/dashboard/orders" onClick={onNavigate}>
          {t('viewOrders')}
        </Link>
      </Button>
    </>
  );
}
