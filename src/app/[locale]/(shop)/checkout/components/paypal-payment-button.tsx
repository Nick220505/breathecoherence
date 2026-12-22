'use client';

import { useState } from 'react';
import {
  PayPalButtons,
  usePayPalScriptReducer,
} from '@paypal/react-paypal-js/sdk-v5';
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

interface PayPalPaymentButtonProps {
  items: PaymentIntentRequest['items'];
  watch: () => Checkout;
  isFormValid: boolean;
}

export function PayPalPaymentButton({
  items,
  watch,
  isFormValid,
}: Readonly<PayPalPaymentButtonProps>) {
  const [{ isPending }] = usePayPalScriptReducer();
  const t = useTranslations('PayPalPaymentButton');
  const router = useRouter();
  const [captureError, setCaptureError] = useState<string | null>(null);

  const buildShippingDetails = (formData: Checkout) => ({
    name: formData.name,
    email: formData.email,
    address: formData.address,
    city: formData.city,
    state: formData.state,
    zipCode: formData.postalCode,
  });

  const createOrder = async (): Promise<string> => {
    setCaptureError(null);

    try {
      const formData = watch();
      const response = await fetch('/api/paypal/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amountCents: 0,
          items,
          shippingDetails: buildShippingDetails(formData),
        }),
      });

      if (!response.ok) {
        setCaptureError(t('error.paymentFailed'));
        console.error('Failed to create PayPal order');
        return '';
      }

      const payPalOrder: PayPalOrderResponse = await response.json();
      return payPalOrder.paypalOrderId;
    } catch (error) {
      console.error('Error creating PayPal order:', error);
      setCaptureError(t('error.unexpected'));
      return '';
    }
  };

  const onApprove = async (data: { orderID: string }): Promise<void> => {
    setCaptureError(null);

    try {
      const response = await fetch('/api/paypal/capture', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ paypalOrderId: data.orderID }),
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

  if (isPending) {
    return (
      <div className="text-muted-foreground flex min-h-[100px] items-center justify-center">
        {t('loading')}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex min-h-[100px] items-center justify-center">
        <PayPalButtons
          style={{
            layout: 'vertical',
            shape: 'rect',
          }}
          createOrder={() => createOrder()}
          onApprove={(data) => onApprove(data)}
          onError={(error) => {
            console.error('PayPal buttons error:', error);
          }}
        />
      </div>
      {captureError && <p className="text-sm text-red-500">{captureError}</p>}
    </div>
  );
}
