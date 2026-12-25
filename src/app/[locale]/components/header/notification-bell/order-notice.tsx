import { useLocale, useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import type { OrderNotification } from '@/features/notifications/types';
import { Link } from '@/i18n/navigation';
import { formatDate } from '@/lib/format-date';

interface OrderNoticeProps {
  notification: OrderNotification;
  onNavigate: () => void;
}

export function OrderNotice({
  notification,
  onNavigate,
}: Readonly<OrderNoticeProps>) {
  const t = useTranslations('OrderNotice');
  const locale = useLocale();

  return (
    <>
      <div>
        <p className="text-sm font-medium">
          {t('orderTitle', { id: notification.orderId.slice(0, 8) })}
        </p>
        <p className="text-muted-foreground mt-1 text-xs">
          {notification.isPaidWithoutStock
            ? t('paidWithoutStock')
            : t(`orderStatus.${notification.status.toLowerCase()}`)}
          {' · '}
          {formatDate(notification.createdAt, locale)}
        </p>
      </div>
      <Button variant="outline" size="sm" asChild>
        <Link
          href={{
            pathname: '/account/orders/[id]',
            params: { id: notification.orderId },
          }}
          onClick={onNavigate}
        >
          {t('viewOrder')}
        </Link>
      </Button>
    </>
  );
}
