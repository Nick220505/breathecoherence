'use client';

import { useId, useState } from 'react';
import { Elements } from '@stripe/react-stripe-js';
import type { Appearance } from '@stripe/stripe-js';
import { AlertCircle, CreditCard, Store, Wallet2 } from 'lucide-react';
import { hasLocale, useLocale, useTranslations } from 'next-intl';
import { useTheme } from 'next-themes';
import { type UseFormReturn, useFormState } from 'react-hook-form';

import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
  FieldTitle,
} from '@/components/ui/field';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Spinner } from '@/components/ui/spinner';
import { CARD_PAYMENT_CURRENCY } from '@/features/checkout/constants';
import { RESERVATION_DAYS } from '@/features/orders/constants';
import type { Checkout, CheckoutRequest } from '@/features/orders/validators';
import { routing } from '@/i18n/routing';
import { loadLocalizedStripe } from '@/lib/stripe-client';

import { PayPalPaymentButton } from './paypal-payment-button';
import { StripePaymentForm } from './stripe-payment-form';

const LIGHT_APPEARANCE: Appearance = {
  theme: 'stripe',
  variables: {
    colorPrimary: '#5240bf',
    colorText: '#19182a',
    borderRadius: '12px',
  },
};
const DARK_APPEARANCE: Appearance = {
  theme: 'night',
  variables: {
    colorPrimary: '#aca6f7',
    colorBackground: '#171724',
    borderRadius: '12px',
  },
};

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

  const methods = [
    {
      value: 'card',
      Icon: CreditCard,
      name: t('cardPayment'),
      description: t('cardDescription'),
    },
    {
      value: 'paypal',
      Icon: Wallet2,
      name: t('paypal'),
      description: t('paypalDescription'),
    },
    {
      value: 'physical',
      Icon: Store,
      name: t('physicalPayment'),
      description: t('physicalDescription', { days: RESERVATION_DAYS }),
    },
  ];

  return (
    <section className="space-y-5 border-t pt-10">
      <h2 id={`${id}-title`} className="text-2xl font-medium">
        {t('paymentMethod')}
      </h2>
      <RadioGroup
        aria-labelledby={`${id}-title`}
        value={paymentMethod}
        onValueChange={onPaymentMethodChange}
      >
        {methods.map(({ value, Icon, name, description }) => (
          <FieldLabel key={value} htmlFor={`${id}-${value}`}>
            <Field orientation="horizontal">
              <Icon className="text-brand mt-0.5 size-5 shrink-0" />
              <FieldContent className="gap-0.5">
                <FieldTitle id={`${id}-${value}-name`} className="text-base">
                  {name}
                </FieldTitle>
                <FieldDescription id={`${id}-${value}-description`}>
                  {description}
                </FieldDescription>
              </FieldContent>
              <RadioGroupItem
                id={`${id}-${value}`}
                value={value}
                aria-labelledby={`${id}-${value}-name`}
                aria-describedby={`${id}-${value}-description`}
              />
            </Field>
          </FieldLabel>
        ))}
      </RadioGroup>

      {taxError && (
        <Alert variant="destructive">
          <AlertCircle />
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
        <div>
          <Elements
            stripe={stripePromise}
            options={{
              mode: 'payment',
              amount: totalCents,
              currency: CARD_PAYMENT_CURRENCY,
              locale: stripeLocale,
              appearance:
                resolvedTheme === 'dark' ? DARK_APPEARANCE : LIGHT_APPEARANCE,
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
        <div>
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
        <div className="space-y-4">
          {physicalOrderError && (
            <p role="alert" className="text-destructive text-sm">
              {physicalOrderError}
            </p>
          )}
          <Button
            type="button"
            size="lg"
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
    </section>
  );
}
