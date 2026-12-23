'use client';

import { useId, useState } from 'react';
import { Elements } from '@stripe/react-stripe-js';
import { AlertCircle, Banknote, CreditCard, Wallet2 } from 'lucide-react';
import { hasLocale, useLocale, useTranslations } from 'next-intl';
import { UseFormReturn } from 'react-hook-form';

import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import type { PaymentIntentResponse } from '@/features/checkout/types';
import type { Checkout, CheckoutRequest } from '@/features/orders/validators';
import { routing } from '@/i18n/routing';
import { loadLocalizedStripe } from '@/lib/stripe-client';

import { PayPalPaymentButton } from './paypal-payment-button';
import { StripePaymentForm } from './stripe-payment-form';

interface CheckoutPaymentMethodProps {
  cardPayment: PaymentIntentResponse | undefined;
  cardPaymentError: string | null;
  cardPaymentNotice: string | null;
  form: UseFormReturn<Checkout>;
  items: CheckoutRequest['items'];
  totalCents: number;
  paymentMethod: string;
  onPaymentMethodChange: (value: string) => void;
  onRetryCardPayment: () => void;
  physicalOrderError: string | null;
  onPlacePhysicalOrder: () => void;
}

export function CheckoutPaymentMethod({
  cardPayment,
  cardPaymentError,
  cardPaymentNotice,
  form,
  items,
  totalCents,
  paymentMethod,
  onPaymentMethodChange,
  onRetryCardPayment,
  physicalOrderError,
  onPlacePhysicalOrder,
}: Readonly<CheckoutPaymentMethodProps>) {
  const t = useTranslations('CheckoutPaymentMethod');
  const locale = useLocale();
  const stripeLocale = hasLocale(routing.locales, locale) ? locale : 'auto';
  const [stripePromise] = useState(() => loadLocalizedStripe(stripeLocale));
  const id = useId();
  const {
    getValues,
    formState: { isValid, isSubmitting },
  } = form;

  return (
    <Card className="bg-card/50 p-6 shadow-lg backdrop-blur-lg">
      <h2 className="mb-4 text-xl font-semibold">{t('paymentMethod')}</h2>
      <RadioGroup
        value={paymentMethod}
        onValueChange={onPaymentMethodChange}
        className="space-y-4"
      >
        <div className="hover:bg-accent flex items-center space-x-3 rounded-lg border p-4 transition-colors">
          <RadioGroupItem value="card" id={`${id}-card`} />
          <Label htmlFor={`${id}-card`} className="flex items-center gap-2">
            <CreditCard className="h-4 w-4" />
            {t('cardPayment')}
          </Label>
        </div>
        <div className="hover:bg-accent flex items-center space-x-3 rounded-lg border p-4 transition-colors">
          <RadioGroupItem value="paypal" id={`${id}-paypal`} />
          <Label htmlFor={`${id}-paypal`} className="flex items-center gap-2">
            <Wallet2 className="h-4 w-4" />
            {t('paypal')}
          </Label>
        </div>
        <div className="hover:bg-accent flex items-center space-x-3 rounded-lg border p-4 transition-colors">
          <RadioGroupItem value="physical" id={`${id}-physical`} />
          <Label htmlFor={`${id}-physical`} className="flex items-center gap-2">
            <Banknote className="h-4 w-4" />
            {t('physicalPayment')}
          </Label>
        </div>
      </RadioGroup>

      {paymentMethod === 'card' && (
        <div className="mt-6 space-y-4">
          {cardPaymentNotice && !cardPaymentError && isValid && (
            <Alert role="status">
              <AlertCircle />
              <AlertDescription>{cardPaymentNotice}</AlertDescription>
            </Alert>
          )}
          {cardPaymentError && isValid ? (
            <div className="flex min-h-[100px] flex-col items-center justify-center gap-4 text-center">
              <p className="text-sm text-red-500">{cardPaymentError}</p>
              <Button
                type="button"
                variant="outline"
                onClick={onRetryCardPayment}
              >
                {t('retryCardPayment')}
              </Button>
            </div>
          ) : cardPayment && isValid ? (
            <Elements
              key={cardPayment.clientSecret}
              stripe={stripePromise}
              options={{
                clientSecret: cardPayment.clientSecret,
                locale: stripeLocale,
              }}
            >
              <StripePaymentForm
                orderId={cardPayment.orderId}
                getValues={getValues}
              />
            </Elements>
          ) : isValid ? (
            <div className="text-muted-foreground flex min-h-[100px] items-center justify-center">
              {t('loadingPaymentForm')}
            </div>
          ) : (
            <div className="text-muted-foreground flex min-h-[100px] items-center justify-center">
              {t('completeForm')}
            </div>
          )}
        </div>
      )}

      {paymentMethod === 'paypal' && (
        <div className="mt-6">
          <PayPalPaymentButton
            items={items}
            totalCents={totalCents}
            getValues={getValues}
            isFormValid={isValid}
          />
        </div>
      )}

      {paymentMethod === 'physical' && (
        <div className="mt-6 space-y-4">
          <p className="text-muted-foreground text-sm">
            {t('physicalPaymentDescription')}
          </p>
          {physicalOrderError && (
            <p className="text-sm text-red-500">{physicalOrderError}</p>
          )}
          <Button
            type="button"
            className="w-full"
            disabled={!isValid || isSubmitting}
            onClick={() => void onPlacePhysicalOrder()}
          >
            {isSubmitting ? t('placingPhysicalOrder') : t('placePhysicalOrder')}
          </Button>
        </div>
      )}
    </Card>
  );
}
