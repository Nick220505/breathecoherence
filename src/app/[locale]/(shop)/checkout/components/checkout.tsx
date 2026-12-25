'use client';

import { useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Lock } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useForm, useWatch } from 'react-hook-form';

import { CartChangesNotice } from '@/components/cart-changes-notice';
import { useCart } from '@/components/providers/cart-provider';
import { Card } from '@/components/ui/card';
import { calculateCheckoutTotals } from '@/features/checkout/pricing';
import {
  MAX_OPEN_RESERVATIONS,
  MAX_RESERVED_UNITS,
} from '@/features/orders/constants';
import { checkoutSchema, type Checkout } from '@/features/orders/validators';
import { authClient } from '@/lib/auth-client';

import { CheckoutEmptyCart } from './checkout-empty-cart';
import { CheckoutGuestNotice } from './checkout-guest-notice';
import { CheckoutLoading } from './checkout-loading';
import { CheckoutOrderSummary } from './checkout-order-summary';
import { CheckoutPaymentMethod } from './checkout-payment-method';
import { ShippingFormFields } from './shipping-form-fields';
import {
  useCheckoutPayment,
  type CheckoutFailure,
} from './use-checkout-payment';

export function Checkout() {
  const t = useTranslations('Checkout');
  const locale = useLocale();
  const { total, cart, isCartReady, refreshCart } = useCart();
  const { data: session, isPending: isSessionPending } =
    authClient.useSession();
  const [paymentMethod, setPaymentMethod] = useState('card');
  const [cardPaymentError, setCardPaymentError] = useState<string | null>(null);
  const [physicalOrderError, setPhysicalOrderError] = useState<string | null>(
    null,
  );

  const form = useForm<Checkout>({
    resolver: zodResolver(checkoutSchema, {
      error: (issue) => {
        const path = issue.path?.join('.') ?? '';

        if (path === 'name' && issue.code === 'too_small') {
          return t('validation.nameMin');
        }
        if (path === 'email' && issue.code === 'invalid_format') {
          return t('validation.emailInvalid');
        }
        if (path === 'address' && issue.code === 'too_small') {
          return t('validation.addressMin');
        }
        if (path === 'city' && issue.code === 'too_small') {
          return t('validation.cityMin');
        }
        if (path === 'state') {
          return t('validation.stateRequired');
        }
        if (path === 'postalCode' && issue.code === 'invalid_format') {
          return t('validation.zipInvalid');
        }
        if (issue.code === 'too_big') {
          return t('validation.tooLong');
        }
      },
    }),
    mode: 'onChange',
    defaultValues: {
      name: '',
      email: '',
      address: '',
      city: '',
      state: '',
      postalCode: '',
      orderNotes: '',
    },
  });

  const { control, handleSubmit, getValues } = form;
  const shippingState = useWatch({ control, name: 'state' });

  const checkoutTotals = calculateCheckoutTotals({
    subtotalCents: total,
    isStorePickup: paymentMethod === 'physical',
    shippingState,
  });

  const checkoutItems = cart.map(({ id, quantity, base, customBlend }) => ({
    id,
    quantity,
    base,
    customBlend: customBlend && {
      base: customBlend.base,
      essenceIds: customBlend.essenceIds,
    },
  }));

  useEffect(() => {
    void refreshCart(locale);
  }, [refreshCart, locale]);

  const getFailureMessage = ({
    step,
    isSignInRequired,
    errorCode,
  }: CheckoutFailure) => {
    if (isSignInRequired) return t('signInRequired');
    if (errorCode && t.has(errorCode))
      return t(errorCode, {
        maxOrders: MAX_OPEN_RESERVATIONS,
        maxUnits: MAX_RESERVED_UNITS,
      });
    return t(`${step}Error`);
  };

  const { prepareCardPayment, placePhysicalOrder } = useCheckoutPayment({
    items: checkoutItems,
    totalCents: checkoutTotals.totalCents,
    getShippingDetails: getValues,
    onFailure: (failure) => {
      const setError =
        failure.step === 'physicalOrder'
          ? setPhysicalOrderError
          : setCardPaymentError;
      setError(getFailureMessage(failure));
    },
  });

  const handlePaymentMethodChange = (value: string) => {
    setPaymentMethod(value);
    setCardPaymentError(null);
  };

  const handleCartChangesDismiss = () => {
    setCardPaymentError(null);
    setPhysicalOrderError(null);
  };

  const submitPhysicalOrder = handleSubmit(async (shippingDetails) => {
    setPhysicalOrderError(null);
    await placePhysicalOrder(shippingDetails);
  });

  if (!isCartReady) {
    return <CheckoutLoading />;
  }

  if (cart.length === 0) {
    return <CheckoutEmptyCart />;
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="enter-rise mx-auto max-w-6xl">
        <div className="mb-8 flex items-center gap-2">
          <Lock className="text-success-foreground h-5 w-5" />
          <h1 className="text-brand-gradient text-3xl font-bold">
            {t('title')}
          </h1>
        </div>

        <div className="mb-8 space-y-4">
          {!isSessionPending && !session && <CheckoutGuestNotice />}
          <CartChangesNotice onDismiss={handleCartChangesDismiss} />
        </div>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
          <div className="space-y-8 lg:col-span-2">
            <Card className="bg-card/50 p-6 shadow-lg backdrop-blur-lg">
              <form onSubmit={submitPhysicalOrder} className="space-y-6">
                <ShippingFormFields form={form} />
              </form>
            </Card>

            <CheckoutPaymentMethod
              cardPaymentError={cardPaymentError}
              onCardPaymentErrorChange={setCardPaymentError}
              onPrepareCardPayment={prepareCardPayment}
              form={form}
              items={checkoutItems}
              totalCents={checkoutTotals.totalCents}
              paymentMethod={paymentMethod}
              onPaymentMethodChange={handlePaymentMethodChange}
              physicalOrderError={physicalOrderError}
              onPlacePhysicalOrder={() => void submitPhysicalOrder()}
            />
          </div>

          <div className="lg:col-span-1">
            <CheckoutOrderSummary totals={checkoutTotals} />
          </div>
        </div>
      </div>
    </div>
  );
}
