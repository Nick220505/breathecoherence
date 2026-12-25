'use client';

import { useSearchParams } from 'next/navigation';
import { useEffect } from 'react';
import { ChevronRight, Package } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { useCart } from '@/components/providers/cart-provider';
import { buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils';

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
    <div className="container mx-auto px-4 py-12">
      <div className="enter-rise mx-auto max-w-3xl">
        <SuccessHeading result={getResult()} />

        {!isPaymentIncomplete && (
          <Card className="bg-card/50 mb-8 overflow-hidden p-6 text-center shadow-lg backdrop-blur-lg">
            <div className="mb-4 flex items-center justify-center gap-2">
              <Package className="text-success-foreground size-5" />
              <h2 className="text-xl font-semibold">{t('orderDetails')}</h2>
            </div>

            <Separator className="mb-6" />

            <div className="space-y-4">
              <OrderReceiptDetails
                receipt={receipt}
                failure={failure}
                isLoading={isLoading}
                isPaymentProcessing={isPaymentProcessing}
                isConfirmationEmailPending={isConfirmationEmailPending}
              />

              <div className="flex flex-col items-center justify-center space-y-4 pt-4 sm:flex-row sm:space-y-0 sm:space-x-4">
                {receipt && (
                  <Link
                    href={{
                      pathname: '/account/orders/[id]',
                      params: { id: receipt.orderId },
                    }}
                    className={cn(
                      buttonVariants(),
                      'from-brand-accent-600 to-brand-600 hover:from-brand-accent-700 hover:to-brand-700 w-full bg-linear-to-r sm:w-auto',
                    )}
                  >
                    {t('viewOrder')}
                    <ChevronRight />
                  </Link>
                )}
                <Link
                  href="/account/orders"
                  className={cn(
                    buttonVariants({ variant: 'outline' }),
                    'w-full sm:w-auto',
                  )}
                >
                  {t('viewAllOrders')}
                </Link>
              </div>
            </div>
          </Card>
        )}

        <div className="text-center">
          <p className="text-muted-foreground mb-4">{t('continueShopping')}</p>
          <Link
            href="/store"
            className={buttonVariants({ variant: 'outline' })}
          >
            {t('backToStore')}
          </Link>
        </div>
      </div>
    </div>
  );
}
