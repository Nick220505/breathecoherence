import { Check } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

import { Button, buttonVariants } from '@/components/ui/button';
import type { LowStockNotification } from '@/features/notifications/types';
import { Link } from '@/i18n/navigation';
import { formatDate } from '@/lib/format-date';
import { cn } from '@/lib/utils';

interface LowStockNoticeProps {
  notification: LowStockNotification;
  onNavigate: () => void;
  onDismiss: (notification: LowStockNotification) => void;
}

export function LowStockNotice({
  notification,
  onNavigate,
  onDismiss,
}: Readonly<LowStockNoticeProps>) {
  const t = useTranslations('LowStockNotice');
  const locale = useLocale();

  return (
    <>
      <div>
        <p className="text-sm font-medium">
          {t('lowStock', { product: notification.productName })}
        </p>
        <p className="text-muted-foreground mt-1 text-xs">
          {t('lowStockQuantity', {
            stock: notification.stock,
            minStock: notification.minStock,
          })}
          {' · '}
          {formatDate(notification.createdAt, locale)}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Link
          href="/dashboard/products"
          onClick={onNavigate}
          className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
        >
          {t('viewProducts')}
        </Link>
        <Button
          variant="outline"
          size="icon"
          className="text-success-foreground hover:text-success-foreground"
          aria-label={t('resolveLowStock')}
          title={t('resolveLowStock')}
          onClick={() => onDismiss(notification)}
        >
          <Check className="h-4 w-4" />
        </Button>
      </div>
    </>
  );
}
