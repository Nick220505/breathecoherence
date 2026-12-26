'use client';

import { useState } from 'react';
import {
  PaymentElement,
  useElements,
  useStripe,
} from '@stripe/react-stripe-js';
import { useLocale, useTranslations } from 'next-intl';
import { type UseFormReturn, useFormState } from 'react-hook-form';

import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import type { Checkout } from '@/features/orders/validators';
import { getPathname, useRouter } from '@/i18n/navigation';

interface StripePaymentFormProps {
  form: UseFormReturn<Checkout>;
  isTotalReady: boolean;
  error: string | null;
  onErrorChange: (error: string | null) => void;
  onPreparePayment: () => Promise<string | null>;
}

export function StripePaymentForm({
  form,
  isTotalReady,
  error,
  onErrorChange,
  onPreparePayment,
}: Readonly<StripePaymentFormProps>) {
  const t = useTranslations('StripePaymentForm');
  const stripe = useStripe();
  const elements = useElements();
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const locale = useLocale();
  const { control, trigger } = form;
  const { isValid } = useFormState({ control });

  const pay = async (): Promise<boolean> => {
    if (!stripe || !elements) return false;

    const { error: validationError } = await elements.submit();
    if (validationError) {
      onErrorChange(validationError.message ?? t('error.unknown'));
      return false;
    }

    const clientSecret = await onPreparePayment();
    if (!clientSecret) return false;

    const { error: paymentError } = await stripe.confirmPayment({
      elements,
      clientSecret,
      confirmParams: {
        return_url: `${window.location.origin}${getPathname({
          locale,
          href: '/checkout/success',
        })}`,
      },
    });
    if (!paymentError) return true;

    if (paymentError.payment_intent?.status === 'succeeded') {
      router.push({
        pathname: '/checkout/success',
        query: { payment_intent: paymentError.payment_intent.id },
      });
      return true;
    }

    onErrorChange(paymentError.message ?? t('error.unknown'));
    return false;
  };

  const handleSubmit = async (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    onErrorChange(null);

    if (!isValid) {
      void trigger(undefined, { shouldFocus: true });
      return;
    }

    setIsLoading(true);
    try {
      const isPaymentDone = await pay();
      setIsLoading(isPaymentDone);
    } catch (error) {
      console.error('Error paying with card:', error);
      onErrorChange(t('error.unexpected'));
      setIsLoading(false);
    }
  };

  return (
    <form onSubmit={(event) => void handleSubmit(event)} className="space-y-6">
      <PaymentElement />
      {error && (
        <p role="alert" className="text-destructive text-sm">
          {error}
        </p>
      )}
      <Button
        type="submit"
        size="lg"
        disabled={!stripe || isLoading || !isTotalReady}
        className="w-full"
      >
        {isLoading ? (
          <>
            <Spinner />
            {t('processing')}
          </>
        ) : (
          t('payNow')
        )}
      </Button>
    </form>
  );
}
