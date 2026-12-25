import { useLocale, useTranslations } from 'next-intl';

import { buttonVariants } from '@/components/ui/button';
import type { OrderNotification } from '@/features/notifications/types';
import { Link } from '@/i18n/navigation';
import { formatDate } from '@/lib/format-date';
import { cn } from '@/lib/utils';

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
      <Link
        href={{
          pathname: '/account/orders/[id]',
          params: { id: notification.orderId },
        }}
        onClick={onNavigate}
        className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
      >
        {t('viewOrder')}
      </Link>
    </>
  );
}
