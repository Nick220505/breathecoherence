import { useState } from 'react';
import { useLocale } from 'next-intl';

import type {
  CheckoutConfirmation,
  PaymentIntentResponse,
} from '@/features/checkout/types';
import type { Checkout, CheckoutRequest } from '@/features/orders/validators';
import { useCart } from '@/features/products/use-cart';
import { useRouter } from '@/i18n/navigation';
import type { ErrorResponse } from '@/lib/types';

interface PendingCardPayment extends PaymentIntentResponse {
  cartFingerprint: string;
}

type CheckoutStep = 'cardPayment' | 'deliveryDetails' | 'physicalOrder' | 'tax';

export interface CheckoutFailure {
  step: CheckoutStep;
  isSignInRequired?: boolean;
  errorCode?: string;
}

interface UseCheckoutPaymentOptions {
  items: CheckoutRequest['items'];
  totalCents: number;
  getShippingDetails: () => Checkout;
  onFailure: (failure: CheckoutFailure) => void;
}

export function useCheckoutPayment({
  items,
  totalCents,
  getShippingDetails,
  onFailure,
}: UseCheckoutPaymentOptions) {
  const locale = useLocale();
  const router = useRouter();
  const { completeCheckout, refreshCart } = useCart();
  const [pendingCardPayment, setPendingCardPayment] =
    useState<PendingCardPayment>();

  const reportFailure = async (response: Response, step: CheckoutStep) => {
    if (response.status === 401) {
      onFailure({ step, isSignInRequired: true });
      return;
    }
    if (response.status === 404 || response.status === 409)
      void refreshCart(locale);
    const { errorCode }: ErrorResponse = await response.json();
    onFailure({ step, errorCode });
  };

  const createCardPayment = async (
    cartFingerprint: string,
  ): Promise<string | null> => {
    const { postalCode, ...shippingDetails } = getShippingDetails();
    const response = await fetch(
      `/api/stripe/create-payment-intent?locale=${locale}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          totalCents,
          items,
          shippingDetails: { ...shippingDetails, zipCode: postalCode },
        }),
      },
    );
    if (!response.ok) {
      await reportFailure(response, 'cardPayment');
      return null;
    }

    const paymentIntent: PaymentIntentResponse = await response.json();
    setPendingCardPayment({ ...paymentIntent, cartFingerprint });
    return paymentIntent.clientSecret;
  };

  const reuseCardPayment = async ({
    orderId,
    clientSecret,
    cartFingerprint,
  }: PendingCardPayment): Promise<string | null> => {
    const response = await fetch(`/api/orders/${orderId}/shipping`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(getShippingDetails()),
    });
    if (response.ok) return clientSecret;

    if (response.status === 409) {
      const { errorCode }: ErrorResponse = await response.clone().json();
      if (errorCode === 'OrderCancelledError') {
        const newClientSecret = await createCardPayment(cartFingerprint);
        return newClientSecret;
      }
    }

    await reportFailure(response, 'deliveryDetails');
    return null;
  };

  const prepareCardPayment = async (): Promise<string | null> => {
    const cartFingerprint = JSON.stringify([totalCents, items]);

    try {
      const clientSecret =
        pendingCardPayment?.cartFingerprint === cartFingerprint
          ? await reuseCardPayment(pendingCardPayment)
          : await createCardPayment(cartFingerprint);
      return clientSecret;
    } catch (error) {
      console.error('Error preparing card payment:', error);
      onFailure({ step: 'cardPayment' });
      return null;
    }
  };

  const placePhysicalOrder = async (shippingDetails: Checkout) => {
    try {
      const response = await fetch(
        `/api/orders/physical-payment?locale=${locale}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ totalCents, items, shippingDetails }),
        },
      );

      if (!response.ok) {
        await reportFailure(response, 'physicalOrder');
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
      onFailure({ step: 'physicalOrder' });
    }
  };

  return { prepareCardPayment, placePhysicalOrder };
}
