'use client';

import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  ChevronRight,
  Clock,
  Package,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useLocale, useTranslations } from 'next-intl';

import { OrderStatusBadge } from '@/components/order-status-badge';
import { useCart } from '@/components/providers/cart-provider';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import type { CheckoutConfirmation } from '@/features/checkout/types';
import type { OrderWithItemsAndProducts } from '@/features/orders/types';
import type { PaymentDetails } from '@/features/payments/types';
import { Link } from '@/i18n/navigation';
import { formatMoney } from '@/lib/money';
import type { ErrorResponse } from '@/lib/types';
import { cn } from '@/lib/utils';

export function CheckoutSuccess() {
  const t = useTranslations('CheckoutSuccess');
  const locale = useLocale();
  const searchParams = useSearchParams();
  const paymentIntentId = searchParams.get('payment_intent');
  const orderId = searchParams.get('order_id');
  const isPhysicalPayment = searchParams.get('payment_method') === 'physical';
  const [orderDetails, setOrderDetails] = useState<CheckoutConfirmation | null>(
    null,
  );
  const [stripeStatus, setStripeStatus] = useState<string>();
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { completeCheckout } = useCart();
  const isConfirmingPayment = Boolean(paymentIntentId) && isLoading;
  const isPaymentProcessing = stripeStatus === 'processing';
  const isPaymentIncomplete =
    stripeStatus !== undefined &&
    stripeStatus !== 'succeeded' &&
    !isPaymentProcessing;
  const isPaymentUnverified =
    !isPhysicalPayment && (paymentIntentId ? Boolean(error) : !orderId);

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

  useEffect(() => {
    const fetchOrderFromPayment = async () => {
      if (!paymentIntentId && !orderId) {
        setIsLoading(false);
        return;
      }

      try {
        const response = await fetch(
          paymentIntentId
            ? `/api/payments/${paymentIntentId}`
            : `/api/orders/${orderId}`,
        );
        if (response.ok) {
          if (paymentIntentId) {
            const paymentDetails: PaymentDetails = await response.json();
            setStripeStatus(paymentDetails.status);
            setOrderDetails({
              orderId: paymentDetails.orderId,
              status:
                paymentDetails.status === 'succeeded' ? 'PAID' : 'PENDING',
              amountCents: paymentDetails.amountCents,
            });
          } else {
            const order: OrderWithItemsAndProducts = await response.json();
            setOrderDetails({
              orderId: order.id,
              status: order.status,
              amountCents: order.totalCents,
            });
          }
        } else {
          const { errorCode }: ErrorResponse = await response.json();
          if (errorCode && t.has(errorCode)) {
            setError(t(errorCode));
          } else {
            setError(t('errorFetchingOrder'));
          }
        }
      } catch (error) {
        console.error('Error fetching order details:', error);
        setError(t('errorFetchingOrder'));
      } finally {
        setIsLoading(false);
      }
    };

    void fetchOrderFromPayment();
  }, [paymentIntentId, orderId, t]);

  const getHeading = () => {
    if (isPhysicalPayment) {
      return { title: t('physicalTitle'), subtitle: t('physicalSubtitle') };
    }
    if (isConfirmingPayment) {
      return { title: t('confirmingTitle'), subtitle: t('confirmingSubtitle') };
    }
    if (isPaymentProcessing) {
      return { title: t('processingTitle'), subtitle: t('processingSubtitle') };
    }
    if (isPaymentIncomplete) {
      return { title: t('incompleteTitle'), subtitle: t('incompleteSubtitle') };
    }
    if (isPaymentUnverified) {
      return { title: t('unverifiedTitle'), subtitle: t('unverifiedSubtitle') };
    }
    return { title: t('title'), subtitle: t('subtitle') };
  };

  const renderHeadingIcon = () => {
    if (isPaymentIncomplete) return <X className="h-12 w-12 text-white" />;
    if (isConfirmingPayment || isPaymentProcessing) {
      return <Clock className="h-12 w-12 text-white" />;
    }
    if (isPaymentUnverified) {
      return <AlertCircle className="h-12 w-12 text-white" />;
    }
    return <Check className="h-12 w-12 text-white" />;
  };

  const heading = getHeading();

  const renderOrderDetails = () => {
    if (isLoading) {
      return (
        <div className="flex justify-center py-8">
          <div className="border-primary h-6 w-6 animate-spin rounded-full border-t-2 border-b-2"></div>
          <span className="ml-2">{t('loadingDetails')}</span>
        </div>
      );
    }

    if (error) {
      return (
        <div className="text-red-500">
          <p>{error}</p>
          <p className="mt-2 text-sm">{t('tryViewOrders')}</p>
        </div>
      );
    }

    if (orderDetails?.orderId) {
      return (
        <>
          <p>
            <span className="text-muted-foreground mr-2">{t('orderId')}:</span>
            <span className="font-medium">
              #{orderDetails.orderId.slice(0, 8)}
            </span>
          </p>
          {Boolean(orderDetails.amountCents) && (
            <p>
              <span className="text-muted-foreground mr-2">
                {t('totalAmount')}:
              </span>
              <span className="font-medium">
                {formatMoney(orderDetails.amountCents, locale)}
              </span>
            </p>
          )}
          <p>
            <span className="text-muted-foreground mr-2">{t('status')}:</span>
            <OrderStatusBadge status={orderDetails.status} />
          </p>
          {!isPaymentProcessing && (
            <p className="text-muted-foreground">{t('confirmationSent')}</p>
          )}
        </>
      );
    }

    return <p className="text-muted-foreground">{t('noOrderDetails')}</p>;
  };

  return (
    <div className="container mx-auto px-4 py-12">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="mx-auto max-w-3xl"
      >
        <div className="mb-12 flex flex-col items-center justify-center text-center">
          <div
            className={cn(
              'mb-6 flex h-24 w-24 items-center justify-center rounded-full',
              isPaymentIncomplete ? 'bg-destructive' : 'bg-primary',
            )}
          >
            {renderHeadingIcon()}
          </div>
          <h1 className="bg-linear-to-r from-purple-600 to-blue-600 bg-clip-text text-4xl font-bold text-transparent">
            {heading.title}
          </h1>
          <p className="text-muted-foreground mt-4 max-w-lg">
            {heading.subtitle}
          </p>
        </div>

        {!isPaymentIncomplete && (
          <Card className="bg-card/50 mb-8 overflow-hidden p-6 text-center shadow-lg backdrop-blur-lg">
            <div className="mb-4 flex items-center justify-center">
              <Package className="mr-2 h-5 w-5 text-green-500" />
              <h2 className="text-xl font-semibold">{t('orderDetails')}</h2>
            </div>

            <Separator className="mb-6" />

            <div className="space-y-4">
              {renderOrderDetails()}

              <div className="flex flex-col items-center justify-center space-y-4 pt-4 sm:flex-row sm:space-y-0 sm:space-x-4">
                {orderDetails?.orderId && (
                  <Button
                    className="w-full bg-linear-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 sm:w-auto"
                    asChild
                  >
                    <Link
                      href={{
                        pathname: '/account/orders/[id]',
                        params: { id: orderDetails.orderId },
                      }}
                    >
                      {t('viewOrder')}
                      <ChevronRight className="ml-1 h-4 w-4" />
                    </Link>
                  </Button>
                )}
                <Button className="w-full sm:w-auto" variant="outline" asChild>
                  <Link href="/account/orders">{t('viewAllOrders')}</Link>
                </Button>
              </div>
            </div>
          </Card>
        )}

        <div className="text-center">
          <p className="text-muted-foreground mb-4">{t('continueShopping')}</p>
          <Button variant="outline" asChild>
            <Link href="/store">{t('backToStore')}</Link>
          </Button>
        </div>
      </motion.div>
    </div>
  );
}
