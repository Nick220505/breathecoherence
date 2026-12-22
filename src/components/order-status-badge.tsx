import { useTranslations } from 'next-intl';

import { Badge } from '@/components/ui/badge';
import type { OrderStatus } from '@/features/orders/schema';
import { cn } from '@/lib/utils';

const statusClassNames: Record<OrderStatus, string> = {
  PENDING: 'bg-status-pending text-status-pending-foreground',
  PAID: 'bg-status-paid text-status-paid-foreground',
  SHIPPED: 'bg-status-shipped text-status-shipped-foreground',
  RETURNED: 'bg-status-returned text-status-returned-foreground',
  CANCELLED: 'bg-status-cancelled text-status-cancelled-foreground',
};

interface OrderStatusBadgeProps {
  status: OrderStatus;
  className?: string;
}

export function OrderStatusBadge({
  status,
  className,
}: Readonly<OrderStatusBadgeProps>) {
  const t = useTranslations('OrderStatusBadge');

  return (
    <Badge
      variant="outline"
      className={cn('border-transparent', statusClassNames[status], className)}
    >
      {t(`status.${status.toLowerCase()}`)}
    </Badge>
  );
}
