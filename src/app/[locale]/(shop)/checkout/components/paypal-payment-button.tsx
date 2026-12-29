'use client';

import { useState } from 'react';
import {
  INSTANCE_LOADING_STATE,
  PayLaterOneTimePaymentButton,
  PayPalGuestPaymentButton,
  PayPalOneTimePaymentButton,
  useEligibleMethods,
  usePayPal,
  VenmoOneTimePaymentButton,
} from '@paypal/react-paypal-js';
import { AlertCircle } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

import { Alert, AlertDescription } from '@/components/ui/alert';
import { Spinner } from '@/components/ui/spinner';
import type { PayPalOrderResponse } from '@/features/checkout/types';
import type { Checkout, CheckoutRequest } from '@/features/orders/validators';
import type { CheckoutConfirmation } from '@/features/payments/types';
import { useCart } from '@/features/products/use-cart';
import { useRouter } from '@/i18n/navigation';
import { PAYPAL_CURRENCY } from '@/lib/paypal/constants';
import type { ErrorResponse } from '@/lib/types';

interface PayPalPaymentButtonProps {
  items: CheckoutRequest['items'];
  totalCents: number;
  getValues: () => Checkout;
  isFormValid: boolean;
  isCalculatingTax: boolean;
  onTotalChange: () => void;
}

export function PayPalPaymentButton({
  items,
  totalCents,
  getValues,
  isFormValid,
  isCalculatingTax,
  onTotalChange,
}: Readonly<PayPalPaymentButtonProps>) {
  const { loadingStatus } = usePayPal();
  const { eligiblePaymentMethods, isLoading: isLoadingEligibility } =
    useEligibleMethods({ payload: { currencyCode: PAYPAL_CURRENCY } });
  const t = useTranslations('PayPalPaymentButton');
  const locale = useLocale();
  const router = useRouter();
  const { refreshCart } = useCart();
  const [captureError, setCaptureError] = useState<string | null>(null);
  const [unresolvedPayment, setUnresolvedPayment] = useState<string | null>(
    null,
  );
  const [failedAttempts, setFailedAttempts] = useState(0);

  const handleError = (error: unknown) => {
    console.error('PayPal payment error:', error);
    setCaptureError((message) => message ?? t('error.paymentFailed'));
    setFailedAttempts((attempts) => attempts + 1);
  };

  const getCreationError = async (response: Response): Promise<string> => {
    if (response.status === 401) return t('error.signInRequired');
    if (response.status === 404 || response.status === 409)
      void refreshCart(locale);

    const { errorCode }: ErrorResponse = await response.json();
    if (errorCode === 'CheckoutTotalChangedError') onTotalChange();
    return errorCode && t.has(`createError.${errorCode}`)
      ? t(`createError.${errorCode}`)
      : t('error.paymentFailed');
  };

  const createOrder = async () => {
    setCaptureError(null);

    try {
      const response = await fetch('/api/paypal/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          totalCents,
          items,
          shippingDetails: getValues(),
        }),
      });
      if (!response.ok) {
        const creationError = await getCreationError(response);
        setCaptureError(creationError);
        throw new Error('Failed to create PayPal order');
      }

      const { paypalOrderId }: PayPalOrderResponse = await response.json();
      return { orderId: paypalOrderId };
    } catch (error) {
      handleError(error);
      throw error;
    }
  };

  const onApprove = async ({ orderId }: { orderId: string }) => {
    setCaptureError(null);

    try {
      const response = await fetch(`/api/paypal/capture?locale=${locale}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ paypalOrderId: orderId }),
      });

      if (!response.ok) {
        const { error, errorCode }: ErrorResponse = await response.json();
        if (errorCode && t.has(errorCode)) {
          setUnresolvedPayment(t(errorCode));
          return;
        }
        if (response.status === 500) throw new Error(error);

        setCaptureError(
          response.status === 402
            ? t('error.declined')
            : t('error.paymentFailed'),
        );
        setFailedAttempts((attempts) => attempts + 1);
        return;
      }

      const confirmation: CheckoutConfirmation = await response.json();
      router.push({
        pathname: '/checkout/success',
        query: {
          order_id: confirmation.orderId,
          payment_method: 'paypal',
        },
      });
    } catch (error) {
      console.error('Error capturing PayPal payment:', error);
      setUnresolvedPayment(t('error.unverified'));
    }
  };

  if (unresolvedPayment) {
    return (
      <Alert variant="destructive">
        <AlertCircle className="h-4 w-4" />
        <AlertDescription>{unresolvedPayment}</AlertDescription>
      </Alert>
    );
  }

  if (!isFormValid) {
    return (
      <div className="text-muted-foreground flex min-h-[100px] items-center justify-center">
        {t('completeForm')}
      </div>
    );
  }

  if (loadingStatus === INSTANCE_LOADING_STATE.REJECTED) {
    return (
      <p role="alert" className="text-destructive text-sm">
        {t('error.unavailable')}
      </p>
    );
  }

  if (
    loadingStatus === INSTANCE_LOADING_STATE.PENDING ||
    isLoadingEligibility ||
    isCalculatingTax
  ) {
    return (
      <div className="text-muted-foreground flex min-h-[100px] items-center justify-center gap-2">
        <Spinner />
        {t('loading')}
      </div>
    );
  }

  const paymentCallbacks = { createOrder, onApprove, onError: handleError };

  return (
    <div className="flex flex-col gap-3 *:w-full [&_paypal-basic-card-button]:block [&_paypal-basic-card-button]:w-full">
      <PayPalOneTimePaymentButton {...paymentCallbacks} />
      {eligiblePaymentMethods?.isEligible('paylater') && (
        <PayLaterOneTimePaymentButton {...paymentCallbacks} />
      )}
      {eligiblePaymentMethods?.isEligible('venmo') && (
        <VenmoOneTimePaymentButton {...paymentCallbacks} />
      )}
      <PayPalGuestPaymentButton key={failedAttempts} {...paymentCallbacks} />
      {captureError && (
        <p role="alert" className="text-destructive text-sm">
          {captureError}
        </p>
      )}
    </div>
  );
}
