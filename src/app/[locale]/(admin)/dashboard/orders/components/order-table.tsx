'use client';

import { Edit } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import type { OrderWithUser } from '@/features/orders/types';

import { UpdateOrderStatusDialog } from './update-order-status-dialog';

interface OrderTableProps {
  orders: OrderWithUser[];
}

export function OrderTable({ orders }: Readonly<OrderTableProps>) {
  const t = useTranslations('OrderTable');
  const locale = useLocale();
  const [updatingOrder, setUpdatingOrder] = useState<OrderWithUser | null>(
    null,
  );

  return (
    <>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t('customerEmail')}</TableHead>
            <TableHead>{t('total')}</TableHead>
            <TableHead>{t('statusLabel')}</TableHead>
            <TableHead>{t('itemCount')}</TableHead>
            <TableHead>{t('createdAt')}</TableHead>
            <TableHead className="text-right">{t('actions')}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {orders.map((order) => (
            <TableRow key={order.id}>
              <TableCell className="font-medium">
                {order.user || t('guest')}
              </TableCell>
              <TableCell>${order.total.toFixed(2)}</TableCell>
              <TableCell>
                <Badge
                  variant={
                    {
                      PENDING: 'secondary' as const,
                      PAID: 'default' as const,
                      SHIPPED: 'outline' as const,
                      RETURNED: 'destructive' as const,
                    }[order.status] ?? ('secondary' as const)
                  }
                >
                  {t(`status.${order.status.toLowerCase()}`)}
                </Badge>
              </TableCell>
              <TableCell>{order.itemCount}</TableCell>
              <TableCell>
                {new Intl.DateTimeFormat(locale, {
                  dateStyle: 'medium',
                  timeStyle: 'short',
                  timeZone: 'America/New_York',
                }).format(new Date(order.createdAt))}
              </TableCell>
              <TableCell className="text-right">
                <div className="flex items-center justify-end gap-2">
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        size="icon"
                        disabled={order.status === 'RETURNED'}
                        onClick={() => setUpdatingOrder(order)}
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>
                      <p>{t('editTooltip')}</p>
                    </TooltipContent>
                  </Tooltip>
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      {updatingOrder && (
        <UpdateOrderStatusDialog
          order={updatingOrder}
          open={!!updatingOrder}
          onOpenChange={(open) => !open && setUpdatingOrder(null)}
        />
      )}
    </>
  );
}
