'use client';

import { zodResolver } from '@hookform/resolvers/zod';

import { Elements } from '@stripe/react-stripe-js';
import { loadStripe } from '@stripe/stripe-js';
import { motion } from 'motion/react';
import { Banknote, CreditCard, Lock, ShoppingBag, Wallet2 } from 'lucide-react';
import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Separator } from '@/components/ui/separator';
import { calculateCheckoutTotals } from '@/features/checkout/pricing';
import type {
  CheckoutConfirmation,
  PaymentIntentResponse,
} from '@/features/checkout/types';
import { checkoutSchema, type Checkout } from '@/features/orders/validators';
import { Link, useRouter } from '@/i18n/routing';
import { useCart } from '@/components/providers/cart-provider';
import type { ErrorResponse } from '@/lib/types';

import { PayPalPaymentButton } from './components/paypal-payment-button';
import { ShippingFormFields } from './components/shipping-form-fields';
import { StripePaymentForm } from './components/stripe-payment-form';

const stripePromise = loadStripe(
  process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY!,
);

export default function CheckoutPage() {
  const t = useTranslations('CheckoutPage');
  const router = useRouter();
  const cart = useCart();
  const { total, cart: cartItems = [] } = cart;
  const [paymentMethod, setPaymentMethod] = useState('card');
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
    watch,
    getValues,
    formState: { isValid, isSubmitting },
  } = form;

  const subtotal = parseFloat(total || '0');
  const {
    subtotal: subtotalBeforeTax,
    tax,
    total: finalTotal,
  } = calculateCheckoutTotals(subtotal);

  const [clientSecret, setClientSecret] = useState<string>();
  const [physicalOrderError, setPhysicalOrderError] = useState<string | null>(
    null,
  );

  const checkoutItems = useMemo(
    () =>
      cartItems.map((item) => ({
        id: item.id,
        name: item.name,
        price: item.price || 0,
        quantity: item.quantity || 1,
        customBlend: item.customBlend,
      })),
    [cartItems],
  );

  const requestedClientSecretsRef = useRef(new Map<string, string>());
  const latestCheckoutFingerprintRef = useRef('');

  const handlePaymentMethodChange = (value: string) => {
    setPaymentMethod(value);
    void form.trigger();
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
      subtotalBeforeTax,
      JSON.stringify(checkoutItems),
    ].join('|');
    latestCheckoutFingerprintRef.current = checkoutFingerprint;

    const cachedClientSecret =
      requestedClientSecretsRef.current.get(checkoutFingerprint);
    if (cachedClientSecret) {
      setClientSecret(cachedClientSecret);
      return;
    }

    const formData = getValues();
    const requestController = new AbortController();
    const fetchClientSecret = async () => {
      try {
        const response = await fetch('/api/stripe/create-payment-intent', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            amount: subtotalBeforeTax,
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
          signal: requestController.signal,
        });
        if (
          requestController.signal.aborted ||
          latestCheckoutFingerprintRef.current !== checkoutFingerprint
        ) {
          return;
        }
        if (!response.ok) {
          const { errorCode }: ErrorResponse = await response.json();
          if (errorCode && t.has(errorCode)) {
            console.error(t(errorCode));
          } else {
            console.error('Failed to create payment intent');
          }
          return;
        }
        const paymentIntent: PaymentIntentResponse = await response.json();
        if (
          requestController.signal.aborted ||
          latestCheckoutFingerprintRef.current !== checkoutFingerprint
        ) {
          return;
        }
        requestedClientSecretsRef.current.set(
          checkoutFingerprint,
          paymentIntent.clientSecret,
        );
        setClientSecret(paymentIntent.clientSecret);
      } catch (error) {
        if (requestController.signal.aborted) {
          return;
        }
        console.error('Error creating payment intent:', error);
      }
    };

    void fetchClientSecret();
    return () => requestController.abort();
  }, [paymentMethod, isValid, checkoutItems, subtotalBeforeTax, getValues, t]);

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
    return (
      <div className="container mx-auto px-4 py-24 text-center">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mx-auto max-w-md space-y-8"
        >
          <ShoppingBag className="text-muted-foreground/50 mx-auto h-12 w-12" />
          <h1 className="text-3xl font-bold">{t('emptyCart')}</h1>
          <p className="text-muted-foreground mb-6">{t('emptyCartMessage')}</p>
          <Link href="/store" className="inline-block">
            <Button className="bg-linear-to-r from-purple-600 to-blue-600 px-8 hover:from-purple-700 hover:to-blue-700">
              {t('continueShopping')}
            </Button>
          </Link>
        </motion.div>
      </div>
    );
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

            <Card className="bg-card/50 p-6 shadow-lg backdrop-blur-lg">
              <h2 className="mb-4 text-xl font-semibold">
                {t('paymentMethod')}
              </h2>
              <RadioGroup
                value={paymentMethod}
                onValueChange={handlePaymentMethodChange}
                className="space-y-4"
              >
                <div className="hover:bg-accent flex items-center space-x-3 rounded-lg border p-4 transition-colors">
                  <RadioGroupItem value="card" id="card" />
                  <Label htmlFor="card" className="flex items-center gap-2">
                    <CreditCard className="h-4 w-4" />
                    {t('cardPayment')}
                  </Label>
                </div>
                <div className="hover:bg-accent flex items-center space-x-3 rounded-lg border p-4 transition-colors">
                  <RadioGroupItem value="paypal" id="paypal" />
                  <Label htmlFor="paypal" className="flex items-center gap-2">
                    <Wallet2 className="h-4 w-4" />
                    {t('paypal')}
                  </Label>
                </div>
                <div className="hover:bg-accent flex items-center space-x-3 rounded-lg border p-4 transition-colors">
                  <RadioGroupItem value="physical" id="physical" />
                  <Label htmlFor="physical" className="flex items-center gap-2">
                    <Banknote className="h-4 w-4" />
                    {t('physicalPayment')}
                  </Label>
                </div>
              </RadioGroup>

              {paymentMethod === 'card' && (
                <div className="mt-6">
                  {(() => {
                    if (clientSecret && isValid) {
                      return (
                        <Elements
                          stripe={stripePromise}
                          options={{ clientSecret }}
                        >
                          <StripePaymentForm />
                        </Elements>
                      );
                    }

                    if (isValid) {
                      return (
                        <div className="text-muted-foreground flex min-h-[100px] items-center justify-center">
                          {t('loadingPaymentForm')}
                        </div>
                      );
                    }

                    return (
                      <div className="text-muted-foreground flex min-h-[100px] items-center justify-center">
                        {t('completeForm')}
                      </div>
                    );
                  })()}
                </div>
              )}

              {paymentMethod === 'paypal' && (
                <div className="mt-6">
                  <PayPalPaymentButton
                    items={checkoutItems}
                    watch={watch}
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
                    onClick={() => void handleSubmit(handlePhysicalOrder)()}
                  >
                    {isSubmitting
                      ? t('placingPhysicalOrder')
                      : t('placePhysicalOrder')}
                  </Button>
                </div>
              )}
            </Card>
          </div>

          <div className="lg:col-span-1">
            <Card className="bg-card/50 sticky top-24 p-6 shadow-lg backdrop-blur-lg">
              <h2 className="mb-4 text-xl font-semibold">
                {t('orderSummary')}
              </h2>
              <div className="space-y-4">
                {cartItems.map((item) => (
                  <div key={item.id} className="flex gap-4">
                    <div className="relative h-16 w-16 overflow-hidden rounded-md border-2 border-dashed">
                      {item.imageBase64 ? (
                        <Image
                          fill
                          sizes="64px"
                          alt={item.name}
                          src={item.imageBase64}
                          className="object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center">
                          <div className="text-muted-foreground/50 h-6 w-6">
                            <svg
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                            >
                              <rect
                                width="18"
                                height="18"
                                x="3"
                                y="3"
                                rx="2"
                                ry="2"
                              />
                              <circle cx="9" cy="9" r="2" />
                              <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
                            </svg>
                          </div>
                        </div>
                      )}
                    </div>
                    <div className="flex-1">
                      <h3 className="truncate leading-none font-medium">
                        {item.name}
                      </h3>
                      <p className="text-muted-foreground mt-1 text-sm">
                        x{item.quantity}
                      </p>
                      <p className="mt-1 text-sm font-medium">
                        ${(item.price * item.quantity).toFixed(2)}
                      </p>
                    </div>
                  </div>
                ))}

                <Separator />

                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span>{t('subtotal')}</span>
                    <span>${subtotalBeforeTax.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span>{t('tax')}</span>
                    <span>${tax.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-lg font-bold">
                    <span>{t('total')}</span>
                    <span>${finalTotal.toFixed(2)}</span>
                  </div>
                </div>
              </div>
            </Card>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
