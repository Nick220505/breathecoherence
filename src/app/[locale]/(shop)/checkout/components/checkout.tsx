'use client';

import { useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Lock, LogIn } from 'lucide-react';
import { motion } from 'motion/react';
import { useLocale, useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';

import { CartChangesNotice } from '@/components/cart-changes-notice';
import { useCart } from '@/components/providers/cart-provider';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { calculateCheckoutTotals } from '@/features/checkout/pricing';
import type {
  CheckoutConfirmation,
  PaymentIntentResponse,
} from '@/features/checkout/types';
import { checkoutSchema, type Checkout } from '@/features/orders/validators';
import { Link, useRouter } from '@/i18n/navigation';
import { authClient } from '@/lib/auth-client';
import type { ErrorResponse } from '@/lib/types';

import { CheckoutEmptyCart } from './checkout-empty-cart';
import { CheckoutLoading } from './checkout-loading';
import { CheckoutOrderSummary } from './checkout-order-summary';
import { CheckoutPaymentMethod } from './checkout-payment-method';
import { ShippingFormFields } from './shipping-form-fields';

interface PendingCardPayment extends PaymentIntentResponse {
  cartFingerprint: string;
}

export function Checkout() {
  const t = useTranslations('Checkout');
  const locale = useLocale();
  const router = useRouter();
  const { total, cart, isCartReady, completeCheckout, refreshCart } = useCart();
  const { data: session, isPending: isSessionPending } =
    authClient.useSession();
  const [paymentMethod, setPaymentMethod] = useState('card');
  const [pendingCardPayment, setPendingCardPayment] =
    useState<PendingCardPayment>();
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
        if (path === 'state' && issue.code === 'too_small') {
          return t('validation.stateMin');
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

  const { handleSubmit, getValues } = form;

  const checkoutTotals = calculateCheckoutTotals(total);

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

  const getResponseError = async (
    response: Response,
    fallbackMessage: string,
  ): Promise<string> => {
    if (response.status === 401) return t('signInRequired');
    if (response.status === 404 || response.status === 409)
      void refreshCart(locale);
    const { errorCode }: ErrorResponse = await response.json();
    if (errorCode && t.has(errorCode)) return t(errorCode);
    return fallbackMessage;
  };

  const handlePaymentMethodChange = (value: string) => {
    setPaymentMethod(value);
    setCardPaymentError(null);
  };

  const handleCartChangesDismiss = () => {
    setCardPaymentError(null);
    setPhysicalOrderError(null);
  };

  const handlePlacePhysicalOrder = () => {
    void handleSubmit(handlePhysicalOrder)();
  };

  const createCardPayment = async (
    cartFingerprint: string,
  ): Promise<string | null> => {
    const { postalCode, ...shippingDetails } = getValues();
    const response = await fetch(
      `/api/stripe/create-payment-intent?locale=${locale}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          totalCents: checkoutTotals.totalCents,
          items: checkoutItems,
          shippingDetails: { ...shippingDetails, zipCode: postalCode },
        }),
      },
    );
    if (!response.ok) {
      const errorMessage = await getResponseError(
        response,
        t('cardPaymentError'),
      );
      setCardPaymentError(errorMessage);
      return null;
    }

    const paymentIntent: PaymentIntentResponse = await response.json();
    setPendingCardPayment({ ...paymentIntent, cartFingerprint });
    return paymentIntent.clientSecret;
  };

  const reuseCardPayment = async ({
    orderId,
    clientSecret,
  }: PendingCardPayment): Promise<string | null> => {
    const response = await fetch(`/api/orders/${orderId}/shipping`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(getValues()),
    });
    if (response.ok) return clientSecret;

    const errorMessage = await getResponseError(
      response,
      t('deliveryDetailsError'),
    );
    setCardPaymentError(errorMessage);
    return null;
  };

  const handlePrepareCardPayment = async (): Promise<string | null> => {
    const cartFingerprint = JSON.stringify([
      checkoutTotals.totalCents,
      checkoutItems,
    ]);

    try {
      const clientSecret =
        pendingCardPayment?.cartFingerprint === cartFingerprint
          ? await reuseCardPayment(pendingCardPayment)
          : await createCardPayment(cartFingerprint);
      return clientSecret;
    } catch (error) {
      console.error('Error preparing card payment:', error);
      setCardPaymentError(t('cardPaymentError'));
      return null;
    }
  };

  const handlePhysicalOrder = async (data: Checkout) => {
    setPhysicalOrderError(null);

    try {
      const response = await fetch(
        `/api/orders/physical-payment?locale=${locale}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            totalCents: checkoutTotals.totalCents,
            items: checkoutItems,
            shippingDetails: data,
          }),
        },
      );

      if (!response.ok) {
        const errorMessage = await getResponseError(
          response,
          t('physicalOrderError'),
        );
        setPhysicalOrderError(errorMessage);
        return;
      }

      const confirmation: CheckoutConfirmation = await response.json();
      completeCheckout(confirmation.orderId);
      router.push({
        pathname: '/checkout/success',
        query: {
          order_id: confirmation.orderId,
          payment_method: 'physical',
        },
      });
    } catch (error) {
      console.error('Error creating physical payment order:', error);
      setPhysicalOrderError(t('physicalOrderError'));
    }
  };

  if (!isCartReady) {
    return <CheckoutLoading />;
  }

  if (cart.length === 0) {
    return <CheckoutEmptyCart />;
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="mx-auto max-w-6xl"
      >
        <div className="mb-8 flex items-center gap-2">
          <Lock className="h-5 w-5 text-green-500" />
          <h1 className="bg-linear-to-r from-purple-600 to-blue-600 bg-clip-text text-3xl font-bold text-transparent">
            {t('title')}
          </h1>
        </div>

        <div className="mb-8 space-y-4">
          {!isSessionPending && !session && (
            <Alert>
              <LogIn />
              <AlertTitle>{t('guest.title')}</AlertTitle>
              <AlertDescription>
                <p>{t('guest.description')}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <Button size="sm" asChild>
                    <Link href="/login">{t('guest.signIn')}</Link>
                  </Button>
                  <Button size="sm" variant="outline" asChild>
                    <Link href="/register">{t('guest.createAccount')}</Link>
                  </Button>
                </div>
              </AlertDescription>
            </Alert>
          )}
          <CartChangesNotice onDismiss={handleCartChangesDismiss} />
        </div>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
          <div className="space-y-8 lg:col-span-2">
            <Card className="bg-card/50 p-6 shadow-lg backdrop-blur-lg">
              <form
                onSubmit={(e) => void handleSubmit(handlePhysicalOrder)(e)}
                className="space-y-6"
              >
                <ShippingFormFields form={form} />
              </form>
            </Card>

            <CheckoutPaymentMethod
              cardPaymentError={cardPaymentError}
              onCardPaymentErrorChange={setCardPaymentError}
              onPrepareCardPayment={handlePrepareCardPayment}
              form={form}
              items={checkoutItems}
              totalCents={checkoutTotals.totalCents}
              paymentMethod={paymentMethod}
              onPaymentMethodChange={handlePaymentMethodChange}
              physicalOrderError={physicalOrderError}
              onPlacePhysicalOrder={handlePlacePhysicalOrder}
            />
          </div>

          <div className="lg:col-span-1">
            <CheckoutOrderSummary totals={checkoutTotals} />
          </div>
        </div>
      </motion.div>
    </div>
  );
}
