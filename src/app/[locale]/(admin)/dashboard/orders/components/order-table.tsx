'use client';

import { useState } from 'react';
import { ClipboardList, Pencil } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

import { OrderStateBadge } from '@/components/order-state-badge';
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

import { OrderDetailsDialog } from './order-details-dialog';
import { OrderReturnNotes } from './order-return-notes';
import { UpdateOrderStatusDialog } from './update-order-status-dialog';

interface OrderTableProps {
  orders: OrderWithUser[];
}

export function OrderTable({ orders }: Readonly<OrderTableProps>) {
  const t = useTranslations('OrderTable');
  const locale = useLocale();
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [viewingOrderId, setViewingOrderId] = useState<string | null>(null);
  const updatingOrder = orders.find((order) => order.id === updatingOrderId);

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
          {orders.length === 0 && (
            <TableRow>
              <TableCell
                colSpan={7}
                className="text-muted-foreground py-8 text-center"
              >
                {t('empty')}
              </TableCell>
            </TableRow>
          )}
          {orders.map((order) => (
            <TableRow key={order.id}>
              <TableCell>
                <p className="font-medium">{order.user || t('guest')}</p>
                <p className="text-muted-foreground font-mono text-xs">
                  #{order.id.slice(0, 8)}
                </p>
              </TableCell>
              <TableCell className="tabular-nums">
                {formatMoney(order.totalCents, locale)}
              </TableCell>
              <TableCell>
                <PaymentMethodLabel paymentMethod={order.paymentMethod} />
              </TableCell>
              <TableCell>
                <OrderStateBadge order={order} />
                <OrderReturnNotes order={order} />
              </TableCell>
              <TableCell>{order.itemCount}</TableCell>
              <TableCell>{formatDate(order.createdAt, locale)}</TableCell>
              <TableCell className="text-right">
                <div className="flex items-center justify-end gap-1">
                  <Tooltip>
                    <TooltipTrigger
                      render={
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={t('detailsTooltip')}
                          onClick={() => setViewingOrderId(order.id)}
                        />
                      }
                    >
                      <ClipboardList />
                    </TooltipTrigger>
                    <TooltipContent>
                      <p>{t('detailsTooltip')}</p>
                    </TooltipContent>
                  </Tooltip>
                  <Tooltip>
                    <TooltipTrigger
                      render={
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={t('editTooltip')}
                          disabled={getNextOrderStatuses(order).length === 0}
                          onClick={() => setUpdatingOrderId(order.id)}
                        />
                      }
                    >
                      <Pencil />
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
        <OrderDetailsDialog
          orderId={viewingOrderId}
          open={!!viewingOrderId}
          onOpenChange={(open) => !open && setViewingOrderId(null)}
        />
      )}

      {updatingOrder && (
        <UpdateOrderStatusDialog
          order={updatingOrder}
          open={!!updatingOrder}
          onOpenChange={(open) => !open && setUpdatingOrderId(null)}
        />
      )}
    </>
  );
}
