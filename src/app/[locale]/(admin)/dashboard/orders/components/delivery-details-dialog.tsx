'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';

import { PaymentMethodLabel } from '@/components/payment-method-label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import type { OrderDelivery } from '@/features/orders/types';

interface DeliveryDetailsDialogProps extends React.ComponentProps<
  typeof Dialog
> {
  orderId: string;
}

export function DeliveryDetailsDialog({
  orderId,
  ...props
}: Readonly<DeliveryDetailsDialogProps>) {
  const t = useTranslations('DeliveryDetailsDialog');
  const [delivery, setDelivery] = useState<OrderDelivery | null>(null);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    const abortController = new AbortController();

    const loadDelivery = async () => {
      try {
        const response = await fetch(`/api/orders/${orderId}/shipping`, {
          signal: abortController.signal,
        });
        if (!response.ok) throw new Error('Failed to load delivery details');
        const orderDelivery: OrderDelivery = await response.json();
        setDelivery(orderDelivery);
      } catch (error) {
        if (abortController.signal.aborted) return;
        console.error('Error loading delivery details:', error);
        setHasError(true);
      }
    };

    void loadDelivery();

    return () => abortController.abort();
  }, [orderId]);

  const renderDelivery = () => {
    if (hasError) return <p className="text-sm text-red-500">{t('error')}</p>;
    if (!delivery) {
      return <p className="text-muted-foreground text-sm">{t('loading')}</p>;
    }

    return (
      <dl className="space-y-4 text-sm">
        <div>
          <dt className="text-muted-foreground">{t('paymentMethod')}</dt>
          <dd>
            <PaymentMethodLabel paymentMethod={delivery.paymentMethod} />
          </dd>
        </div>
        {delivery.shippingAddress ? (
          <>
            <div>
              <dt className="text-muted-foreground">{t('customer')}</dt>
              <dd className="wrap-anywhere">{delivery.customerName}</dd>
              <dd className="wrap-anywhere">{delivery.customerEmail}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">{t('address')}</dt>
              <dd className="wrap-anywhere">{delivery.shippingAddress}</dd>
              <dd className="wrap-anywhere">
                {delivery.shippingCity}, {delivery.shippingState}{' '}
                {delivery.shippingZipCode}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">{t('notes')}</dt>
              <dd className="wrap-anywhere whitespace-pre-wrap">
                {delivery.notes ?? t('noNotes')}
              </dd>
            </div>
          </>
        ) : (
          <p className="text-muted-foreground">{t('notRecorded')}</p>
        )}
      </dl>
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
        {renderDelivery()}
      </DialogContent>
    </Dialog>
  );
}
