'use client';

import { useState } from 'react';
import {
  PaymentElement,
  useElements,
  useStripe,
} from '@stripe/react-stripe-js';
import { useLocale, useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import type { Checkout } from '@/features/orders/validators';
import { getPathname } from '@/i18n/navigation';
import type { ErrorResponse } from '@/lib/types';

interface StripePaymentFormProps {
  orderId: string;
  getValues: () => Checkout;
}

export function StripePaymentForm({
  orderId,
  getValues,
}: Readonly<StripePaymentFormProps>) {
  const t = useTranslations('StripePaymentForm');
  const stripe = useStripe();
  const elements = useElements();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const locale = useLocale();

  const saveDeliveryDetails = async (): Promise<string | null> => {
    const response = await fetch(`/api/orders/${orderId}/shipping`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(getValues()),
    });
    if (response.ok) return null;
    if (response.status === 401) return t('error.signInRequired');

    const { errorCode }: ErrorResponse = await response.json();
    if (errorCode && t.has(errorCode)) return t(errorCode);
    return t('error.saveDeliveryDetails');
  };

  const handleSubmit = async (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!stripe || !elements) {
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const { error: validationError } = await elements.submit();
      if (validationError) {
        setError(validationError.message ?? t('error.unknown'));
        setIsLoading(false);
        return;
      }

      const deliveryDetailsError = await saveDeliveryDetails();
      if (deliveryDetailsError) {
        setError(deliveryDetailsError);
        setIsLoading(false);
        return;
      }

      const { error: submitError } = await stripe.confirmPayment({
        elements,
        confirmParams: {
          return_url: `${window.location.origin}${getPathname({
            locale,
            href: '/checkout/success',
          })}`,
        },
      });

      if (submitError) {
        setError(submitError.message ?? t('error.unknown'));
        setIsLoading(false);
      }
    } catch (e) {
      console.error('Error:', e);
      setError(t('error.unexpected'));
      setIsLoading(false);
    }
  };

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-6">
      <PaymentElement />
      {error && <p className="text-sm text-red-500">{error}</p>}
      <Button type="submit" disabled={!stripe || isLoading} className="w-full">
        {isLoading ? t('processing') : t('payNow')}
      </Button>
    </form>
  );
}
