import { useEffect, useState } from 'react';

import type { TaxQuote } from '@/features/checkout/types';
import {
  taxAddressSchema,
  type TaxAddress,
  type TaxQuoteRequest,
} from '@/features/orders/validators';
import type { ErrorResponse } from '@/lib/types';

import type { CheckoutFailure } from './use-checkout-payment';

const TYPING_PAUSE_MS = 700;

interface UseDeliveryTaxOptions {
  items: TaxQuoteRequest['items'];
  subtotalCents: number;
  shippingAddress: TaxAddress;
  isEnabled: boolean;
}

interface TaxResult {
  quoteKey: string;
  taxCents: number | null;
  failure: CheckoutFailure | null;
}

export function useDeliveryTax({
  items,
  subtotalCents,
  shippingAddress,
  isEnabled,
}: UseDeliveryTaxOptions) {
  const [result, setResult] = useState<TaxResult>();
  const [attempt, setAttempt] = useState(0);

  const canCalculate =
    isEnabled &&
    items.length > 0 &&
    taxAddressSchema.safeParse(shippingAddress).success;
  const requestBody = canCalculate
    ? JSON.stringify({ items, shippingAddress })
    : null;
  const quoteKey = `${attempt}-${subtotalCents}-${requestBody}`;

  useEffect(() => {
    if (!requestBody) return;

    const controller = new AbortController();
    const { signal } = controller;

    const calculate = async () => {
      try {
        const response = await fetch('/api/checkout/tax', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: requestBody,
          signal,
        });
        if (!response.ok) {
          const { errorCode }: ErrorResponse = await response.json();
          if (signal.aborted) return;

          const failure: CheckoutFailure = {
            step: 'tax',
            isSignInRequired: response.status === 401,
            errorCode,
          };
          setResult({ quoteKey, taxCents: null, failure });
          return;
        }

        const { taxCents }: TaxQuote = await response.json();
        if (!signal.aborted) setResult({ quoteKey, taxCents, failure: null });
      } catch (error) {
        if (signal.aborted) return;

        console.error('Error calculating the sales tax:', error);
        setResult({ quoteKey, taxCents: null, failure: { step: 'tax' } });
      }
    };

    const typingPause = setTimeout(() => void calculate(), TYPING_PAUSE_MS);
    return () => {
      clearTimeout(typingPause);
      controller.abort();
    };
  }, [quoteKey, requestBody]);

  const latestResult = result?.quoteKey === quoteKey ? result : null;

  return {
    taxCents: latestResult?.taxCents ?? null,
    failure: latestResult?.failure ?? null,
    isCalculating: requestBody !== null && !latestResult,
    retry: () => setAttempt((currentAttempt) => currentAttempt + 1),
  };
}
