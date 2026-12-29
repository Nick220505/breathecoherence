'use client';

import { useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';

import type { ControlledDialogProps } from '@/components/controlled-dialog-props';
import { OrderItemName } from '@/components/order-item-name';
import { PaymentMethodLabel } from '@/components/payment-method-label';
import { ReturnRequestList } from '@/components/return-request-list';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Spinner } from '@/components/ui/spinner';
import type { OrderDetails } from '@/features/returns/types';
import { formatCalendarDate } from '@/lib/format-date';

import { RefundList } from './refund-list';

interface OrderDetailsDialogProps extends ControlledDialogProps {
  orderId: string;
}

export function OrderDetailsDialog({
  orderId,
  ...props
}: Readonly<OrderDetailsDialogProps>) {
  const t = useTranslations('OrderDetailsDialog');
  const locale = useLocale();
  const [order, setOrder] = useState<OrderDetails | null>(null);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    const abortController = new AbortController();

    const loadOrder = async () => {
      try {
        const response = await fetch(
          `/api/orders/${orderId}?locale=${locale}`,
          { signal: abortController.signal },
        );
        if (!response.ok) throw new Error('Failed to load the order');
        const loadedOrder: OrderDetails = await response.json();
        setOrder(loadedOrder);
      } catch (error) {
        if (abortController.signal.aborted) return;
        console.error('Error loading the order:', error);
        setHasError(true);
      }
    };

    void loadOrder();

    return () => abortController.abort();
  }, [orderId, locale]);

  const renderOrder = () => {
    if (hasError)
      return <p className="text-destructive text-sm">{t('error')}</p>;
    if (!order) {
      return (
        <p className="text-muted-foreground flex items-center gap-2 text-sm">
          <Spinner />
          {t('loading')}
        </p>
      );
    }

    return (
      <div className="space-y-4">
        <dl className="space-y-4 text-sm">
          <div>
            <dt className="text-muted-foreground">{t('products')}</dt>
            <dd>
              <ul className="space-y-2">
                {order.items.map((item) => (
                  <li key={item.id} className="flex gap-2">
                    <span className="shrink-0">
                      {t('units', { quantity: item.quantity })}
                    </span>
                    <OrderItemName item={item} />
                  </li>
                ))}
              </ul>
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">{t('paymentMethod')}</dt>
            <dd>
              <PaymentMethodLabel paymentMethod={order.paymentMethod} />
            </dd>
          </div>
          {order.status === 'PENDING' && order.reservedUntil && (
            <div>
              <dt className="text-muted-foreground">{t('reservedUntil')}</dt>
              <dd>{formatCalendarDate(order.reservedUntil, locale)}</dd>
            </div>
          )}
          {order.shippingAddress ? (
            <>
              <div>
                <dt className="text-muted-foreground">{t('customer')}</dt>
                <dd className="wrap-anywhere">{order.customerName}</dd>
                <dd className="wrap-anywhere">{order.customerEmail}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">{t('address')}</dt>
                <dd className="wrap-anywhere">{order.shippingAddress}</dd>
                <dd className="wrap-anywhere">
                  {order.shippingCity}, {order.shippingState}{' '}
                  {order.shippingZipCode}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">{t('notes')}</dt>
                <dd className="wrap-anywhere whitespace-pre-wrap">
                  {order.notes ?? t('noNotes')}
                </dd>
              </div>
            </>
          ) : (
            <p className="text-muted-foreground">{t('notRecorded')}</p>
          )}
        </dl>
        {order.returnRequests.length > 0 && (
          <ReturnRequestList requests={order.returnRequests} />
        )}
        {order.refunds.length > 0 && <RefundList refunds={order.refunds} />}
      </div>
    );
  };

  return (
    <Dialog {...props}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>{t('title')}</DialogTitle>
          <DialogDescription className="wrap-anywhere">
            {t('description', { orderId })}
          </DialogDescription>
        </DialogHeader>
        {renderOrder()}
      </DialogContent>
    </Dialog>
  );
}
