'use client';

import { useState } from 'react';
import { Edit, MapPin } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

import { OrderStatusBadge } from '@/components/order-status-badge';
import { PaymentMethodLabel } from '@/components/payment-method-label';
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
import { getNextOrderStatuses } from '@/features/orders/status-transitions';
import type { OrderWithUser } from '@/features/orders/types';
import { formatDate } from '@/lib/format-date';
import { formatMoney } from '@/lib/money';

import { DeliveryDetailsDialog } from './delivery-details-dialog';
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
  const [viewingOrderId, setViewingOrderId] = useState<string | null>(null);

  return (
    <>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t('customerEmail')}</TableHead>
            <TableHead>{t('total')}</TableHead>
            <TableHead>{t('paymentMethod')}</TableHead>
            <TableHead>{t('statusLabel')}</TableHead>
            <TableHead>{t('itemCount')}</TableHead>
            <TableHead>{t('createdAt')}</TableHead>
            <TableHead className="text-right">{t('actions')}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {orders.map((order) => (
            <TableRow key={order.id}>
              <TableCell>
                <p className="font-medium">{order.user || t('guest')}</p>
                <p className="text-muted-foreground font-mono text-xs">
                  #{order.id.slice(0, 8)}
                </p>
              </TableCell>
              <TableCell>{formatMoney(order.totalCents, locale)}</TableCell>
              <TableCell>
                <PaymentMethodLabel paymentMethod={order.paymentMethod} />
              </TableCell>
              <TableCell>
                <OrderStatusBadge status={order.status} />
              </TableCell>
              <TableCell>{order.itemCount}</TableCell>
              <TableCell>{formatDate(order.createdAt, locale)}</TableCell>
              <TableCell className="text-right">
                <div className="flex items-center justify-end gap-2">
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        size="icon"
                        variant="outline"
                        aria-label={t('deliveryTooltip')}
                        onClick={() => setViewingOrderId(order.id)}
                      >
                        <MapPin className="h-4 w-4" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>
                      <p>{t('deliveryTooltip')}</p>
                    </TooltipContent>
                  </Tooltip>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        size="icon"
                        aria-label={t('editTooltip')}
                        disabled={getNextOrderStatuses(order).length === 0}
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

      {viewingOrderId && (
        <DeliveryDetailsDialog
          orderId={viewingOrderId}
          open={!!viewingOrderId}
          onOpenChange={(open) => !open && setViewingOrderId(null)}
        />
      )}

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
