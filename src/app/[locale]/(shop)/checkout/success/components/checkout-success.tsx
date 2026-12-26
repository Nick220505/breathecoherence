'use client';

import { useSearchParams } from 'next/navigation';
import { useEffect } from 'react';
import { useTranslations } from 'next-intl';

import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useCart } from '@/features/products/use-cart';
import { Link } from '@/i18n/navigation';

import { OrderReceiptDetails } from './order-receipt-details';
import { SuccessHeading, type CheckoutResult } from './success-heading';
import { useOrderReceipt } from './use-order-receipt';

export function CheckoutSuccess() {
  const t = useTranslations('CheckoutSuccess');
  const searchParams = useSearchParams();
  const paymentIntentId = searchParams.get('payment_intent');
  const orderId = searchParams.get('order_id');
  const isPhysicalPayment = searchParams.get('payment_method') === 'physical';
  const { completeCheckout } = useCart();
  const {
    receipt,
    paymentStatus,
    isLoading,
    failure,
    isConfirmationEmailPending,
  } = useOrderReceipt({ paymentIntentId, orderId });
  const isConfirmingPayment = Boolean(paymentIntentId) && isLoading;
  const isPaymentProcessing = paymentStatus === 'processing';
  const isPaymentIncomplete =
    paymentStatus !== undefined &&
    paymentStatus !== 'succeeded' &&
    !isPaymentProcessing;
  const isPaymentUnverified =
    !isPhysicalPayment && (paymentIntentId ? Boolean(failure) : !orderId);

  useEffect(() => {
    const checkoutId = paymentIntentId ?? orderId;
    if (!checkoutId || isConfirmingPayment || isPaymentIncomplete) return;

    completeCheckout(checkoutId);
  }, [
    paymentIntentId,
    orderId,
    isConfirmingPayment,
    isPaymentIncomplete,
    completeCheckout,
  ]);

  const getResult = (): CheckoutResult => {
    if (isPhysicalPayment) return 'physical';
    if (isConfirmingPayment) return 'confirming';
    if (isPaymentProcessing) return 'processing';
    if (isPaymentIncomplete) return 'incomplete';
    if (isPaymentUnverified) return 'unverified';
    return 'completed';
  };

  return (
    <div className="page-container max-w-2xl space-y-8 py-12 sm:py-16">
      <SuccessHeading result={getResult()} />

      {!isPaymentIncomplete && (
        <Card className="gap-5">
          <h2 className="px-6 text-xl font-medium">{t('orderDetails')}</h2>
          <CardContent className="space-y-6">
            <OrderReceiptDetails
              receipt={receipt}
              failure={failure}
              isLoading={isLoading}
              isPaymentProcessing={isPaymentProcessing}
              isConfirmationEmailPending={isConfirmationEmailPending}
            />
            <div className="flex flex-col gap-3 sm:flex-row">
              {receipt && (
                <Link
                  href={{
                    pathname: '/account/orders/[id]',
                    params: { id: receipt.orderId },
                  }}
                  className={buttonVariants()}
                >
                  {t('viewOrder')}
                </Link>
              )}
              <Link
                href="/account/orders"
                className={buttonVariants({ variant: 'outline' })}
              >
                {t('viewAllOrders')}
              </Link>
            </div>
          </CardContent>
        </Card>
      )}

      <p className="text-center">
        <Link href="/store" className={buttonVariants({ variant: 'link' })}>
          {t('backToStore')}
        </Link>
      </p>
    </div>
  );
}
