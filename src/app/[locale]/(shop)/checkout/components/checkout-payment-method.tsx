'use client';

import { useId, useState } from 'react';
import { Elements } from '@stripe/react-stripe-js';
import { AlertCircle, Banknote, CreditCard, Wallet2 } from 'lucide-react';
import { hasLocale, useLocale, useTranslations } from 'next-intl';
import { useTheme } from 'next-themes';
import { type UseFormReturn, useFormState } from 'react-hook-form';

import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Spinner } from '@/components/ui/spinner';
import { CARD_PAYMENT_CURRENCY } from '@/features/checkout/constants';
import { RESERVATION_DAYS } from '@/features/orders/constants';
import type { Checkout, CheckoutRequest } from '@/features/orders/validators';
import { routing } from '@/i18n/routing';
import { loadLocalizedStripe } from '@/lib/stripe-client';

import { PayPalPaymentButton } from './paypal-payment-button';
import { StripePaymentForm } from './stripe-payment-form';

interface CheckoutPaymentMethodProps {
  cardPaymentError: string | null;
  onCardPaymentErrorChange: (error: string | null) => void;
  onPrepareCardPayment: () => Promise<string | null>;
  form: UseFormReturn<Checkout>;
  isCalculatingTax: boolean;
  taxError: string | null;
  onTaxRetry: () => void;
  items: CheckoutRequest['items'];
  totalCents: number;
  paymentMethod: string;
  onPaymentMethodChange: (value: string) => void;
  physicalOrderError: string | null;
  onPlacePhysicalOrder: () => void;
}

export function CheckoutPaymentMethod({
  cardPaymentError,
  onCardPaymentErrorChange,
  onPrepareCardPayment,
  form,
  isCalculatingTax,
  taxError,
  onTaxRetry,
  items,
  totalCents,
  paymentMethod,
  onPaymentMethodChange,
  physicalOrderError,
  onPlacePhysicalOrder,
}: Readonly<CheckoutPaymentMethodProps>) {
  const t = useTranslations('CheckoutPaymentMethod');
  const locale = useLocale();
  const stripeLocale = hasLocale(routing.locales, locale) ? locale : 'auto';
  const [stripePromise] = useState(() => loadLocalizedStripe(stripeLocale));
  const { resolvedTheme } = useTheme();
  const id = useId();
  const { control, getValues } = form;
  const { isValid, isSubmitting } = useFormState({ control });
  const isTotalReady = !isCalculatingTax && !taxError;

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

      {taxError && (
        <Alert variant="destructive" className="mt-6">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            <p>{taxError}</p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onTaxRetry}
            >
              {t('retryTax')}
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {paymentMethod === 'card' && (
        <div className="mt-6">
          <Elements
            stripe={stripePromise}
            options={{
              mode: 'payment',
              amount: totalCents,
              currency: CARD_PAYMENT_CURRENCY,
              locale: stripeLocale,
              appearance: {
                theme: resolvedTheme === 'dark' ? 'night' : 'stripe',
              },
            }}
          >
            <StripePaymentForm
              form={form}
              isTotalReady={isTotalReady}
              error={cardPaymentError}
              onErrorChange={onCardPaymentErrorChange}
              onPreparePayment={onPrepareCardPayment}
            />
          </Elements>
        </div>
      )}

      {paymentMethod === 'paypal' && !taxError && (
        <div className="mt-6">
          <PayPalPaymentButton
            items={items}
            totalCents={totalCents}
            getValues={getValues}
            isFormValid={isValid}
            isCalculatingTax={isCalculatingTax}
            onTotalChange={onTaxRetry}
          />
        </div>
      )}

      {paymentMethod === 'physical' && (
        <div className="mt-6 space-y-4">
          <p className="text-muted-foreground text-sm">
            {t('physicalPaymentDescription', { days: RESERVATION_DAYS })}
          </p>
          {physicalOrderError && (
            <p role="alert" className="text-destructive text-sm">
              {physicalOrderError}
            </p>
          )}
          <Button
            type="button"
            className="w-full"
            disabled={isSubmitting}
            onClick={() => void onPlacePhysicalOrder()}
          >
            {isSubmitting ? (
              <>
                <Spinner />
                {t('placingPhysicalOrder')}
              </>
            ) : (
              t('placePhysicalOrder')
            )}
          </Button>
        </div>
      )}
    </Card>
  );
}
