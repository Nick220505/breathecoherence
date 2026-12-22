'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Lock } from 'lucide-react';
import { motion } from 'motion/react';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';

import { useCart } from '@/components/providers/cart-provider';
import { Card } from '@/components/ui/card';
import { calculateCheckoutTotals } from '@/features/checkout/pricing';
import type {
  CheckoutConfirmation,
  PaymentIntentResponse,
} from '@/features/checkout/types';
import { checkoutSchema, type Checkout } from '@/features/orders/validators';
import { useRouter } from '@/i18n/navigation';
import type { ErrorResponse } from '@/lib/types';

import { CheckoutEmptyCart } from './checkout-empty-cart';
import { CheckoutOrderSummary } from './checkout-order-summary';
import { CheckoutPaymentMethod } from './checkout-payment-method';
import { ShippingFormFields } from './shipping-form-fields';

type CardPaymentSetup = { clientSecret: string } | { error: string };

export function Checkout() {
  const t = useTranslations('Checkout');
  const router = useRouter();
  const cart = useCart();
  const { total, cart: cartItems = [] } = cart;
  const [paymentMethod, setPaymentMethod] = useState('card');
  const [clientSecret, setClientSecret] = useState<string>();
  const [cardPaymentError, setCardPaymentError] = useState<string | null>(null);
  const [cardPaymentRetries, setCardPaymentRetries] = useState(0);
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

  const {
    handleSubmit,
    getValues,
    formState: { isValid },
  } = form;

  const checkoutTotals = calculateCheckoutTotals(total);

  const checkoutItems = useMemo(
    () =>
      cartItems.map((item) => ({
        id: item.id,
        name: item.name,
        priceCents: item.priceCents || 0,
        quantity: item.quantity || 1,
        customBlend: item.customBlend,
      })),
    [cartItems],
  );

  const requestedClientSecretsRef = useRef(new Map<string, string>());
  const inFlightClientSecretsRef = useRef(
    new Map<string, Promise<CardPaymentSetup>>(),
  );
  const latestCheckoutFingerprintRef = useRef('');

  const handlePaymentMethodChange = (value: string) => {
    setPaymentMethod(value);
    void form.trigger();
  };

  const handleRetryCardPayment = () => {
    setCardPaymentRetries((retries) => retries + 1);
  };

  const handlePlacePhysicalOrder = () => {
    void handleSubmit(handlePhysicalOrder)();
  };

  useEffect(() => {
    if (paymentMethod !== 'card') return;

    if (!isValid) {
      const timer = setTimeout(() => {
        setClientSecret(undefined);
      }, 0);
      return () => clearTimeout(timer);
    }

    const checkoutFingerprint = [
      checkoutTotals.subtotalCents,
      JSON.stringify(checkoutItems),
    ].join('|');
    latestCheckoutFingerprintRef.current = checkoutFingerprint;

    const cachedClientSecret =
      requestedClientSecretsRef.current.get(checkoutFingerprint);
    if (cachedClientSecret) {
      setCardPaymentError(null);
      setClientSecret(cachedClientSecret);
      return;
    }

    const formData = getValues();
    const requestClientSecret = async (): Promise<CardPaymentSetup> => {
      try {
        const response = await fetch('/api/stripe/create-payment-intent', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            amountCents: checkoutTotals.subtotalCents,
            items: checkoutItems,
            shippingDetails: {
              name: formData.name || '',
              email: formData.email || '',
              address: formData.address || '',
              city: formData.city || '',
              state: formData.state || '',
              zipCode: formData.postalCode || '',
            },
          }),
        });
        if (response.status === 401) return { error: t('signInRequired') };
        if (!response.ok) {
          const { errorCode }: ErrorResponse = await response.json();
          if (errorCode && t.has(errorCode)) {
            return { error: t(errorCode) };
          }
          return { error: t('cardPaymentError') };
        }
        const paymentIntent: PaymentIntentResponse = await response.json();
        return { clientSecret: paymentIntent.clientSecret };
      } catch (error) {
        console.error('Error creating payment intent:', error);
        return { error: t('cardPaymentError') };
      }
    };

    let requestPromise =
      inFlightClientSecretsRef.current.get(checkoutFingerprint);
    if (!requestPromise) {
      requestPromise = requestClientSecret();
      inFlightClientSecretsRef.current.set(checkoutFingerprint, requestPromise);
    }

    const applyClientSecret = async () => {
      setCardPaymentError(null);
      const cardPaymentSetup = await requestPromise;
      inFlightClientSecretsRef.current.delete(checkoutFingerprint);

      if (latestCheckoutFingerprintRef.current !== checkoutFingerprint) return;

      if ('error' in cardPaymentSetup) {
        setClientSecret(undefined);
        setCardPaymentError(cardPaymentSetup.error);
        return;
      }

      requestedClientSecretsRef.current.set(
        checkoutFingerprint,
        cardPaymentSetup.clientSecret,
      );
      setClientSecret(cardPaymentSetup.clientSecret);
    };

    void applyClientSecret();
  }, [
    paymentMethod,
    isValid,
    checkoutItems,
    checkoutTotals.subtotalCents,
    cardPaymentRetries,
    getValues,
    t,
  ]);

  const handlePhysicalOrder = async (data: Checkout) => {
    setPhysicalOrderError(null);

    try {
      const response = await fetch('/api/orders/physical-payment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: cartItems.map((item) => ({
            id: item.id,
            quantity: item.quantity,
            customBlend: item.customBlend,
          })),
          shippingDetails: data,
        }),
      });

      if (!response.ok) {
        const errorResponse: ErrorResponse = await response.json();
        setPhysicalOrderError(errorResponse.error || t('physicalOrderError'));
        return;
      }

      const confirmation: CheckoutConfirmation = await response.json();
      cartItems.forEach((item) => cart.removeFromCart(item.id));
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

  if (!cart || cartItems.length === 0) {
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
              clientSecret={clientSecret}
              cardPaymentError={cardPaymentError}
              form={form}
              items={checkoutItems}
              paymentMethod={paymentMethod}
              onPaymentMethodChange={handlePaymentMethodChange}
              onRetryCardPayment={handleRetryCardPayment}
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
