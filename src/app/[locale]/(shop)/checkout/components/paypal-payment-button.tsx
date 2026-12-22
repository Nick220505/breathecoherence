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
} from '@paypal/react-paypal-js/sdk-v6';
import { useTranslations } from 'next-intl';

import type {
  CheckoutConfirmation,
  PayPalOrderResponse,
} from '@/features/checkout/types';
import {
  type Checkout,
  type PaymentIntentRequest,
} from '@/features/orders/validators';
import { useRouter } from '@/i18n/navigation';
import { PAYPAL_CURRENCY } from '@/lib/paypal/constants';

interface PayPalPaymentButtonProps {
  items: PaymentIntentRequest['items'];
  getValues: () => Checkout;
  isFormValid: boolean;
}

export function PayPalPaymentButton({
  items,
  getValues,
  isFormValid,
}: Readonly<PayPalPaymentButtonProps>) {
  const { loadingStatus } = usePayPal();
  const { eligiblePaymentMethods, isLoading: isLoadingEligibility } =
    useEligibleMethods({ payload: { currencyCode: PAYPAL_CURRENCY } });
  const t = useTranslations('PayPalPaymentButton');
  const router = useRouter();
  const [captureError, setCaptureError] = useState<string | null>(null);
  const [failedAttempts, setFailedAttempts] = useState(0);

  const buildShippingDetails = (formData: Checkout) => ({
    name: formData.name,
    email: formData.email,
    address: formData.address,
    city: formData.city,
    state: formData.state,
    zipCode: formData.postalCode,
  });

  const handleError = (error: unknown) => {
    console.error('PayPal payment error:', error);
    setCaptureError(t('error.paymentFailed'));
    setFailedAttempts((attempts) => attempts + 1);
  };

  const createOrder = async () => {
    setCaptureError(null);

    try {
      const formData = getValues();
      const response = await fetch('/api/paypal/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amountCents: 0,
          items,
          shippingDetails: buildShippingDetails(formData),
        }),
      });
      if (!response.ok) throw new Error('Failed to create PayPal order');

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
      const response = await fetch('/api/paypal/capture', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ paypalOrderId: orderId }),
      });

      if (!response.ok) {
        setCaptureError(t('error.paymentFailed'));
        console.error('Failed to capture PayPal payment');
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
      setCaptureError(t('error.unexpected'));
    }
  };

  if (!isFormValid) {
    return (
      <div className="text-muted-foreground flex min-h-[100px] items-center justify-center">
        {t('completeForm')}
      </div>
    );
  }

  if (loadingStatus === INSTANCE_LOADING_STATE.REJECTED) {
    return <p className="text-sm text-red-500">{t('error.unavailable')}</p>;
  }

  if (
    loadingStatus === INSTANCE_LOADING_STATE.PENDING ||
    isLoadingEligibility
  ) {
    return (
      <div className="text-muted-foreground flex min-h-[100px] items-center justify-center">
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
      {captureError && <p className="text-sm text-red-500">{captureError}</p>}
    </div>
  );
}
