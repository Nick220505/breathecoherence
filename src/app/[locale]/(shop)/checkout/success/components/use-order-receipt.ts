import { useEffect, useState } from 'react';
import { useLocale } from 'next-intl';

import { getOrderReceipt } from '@/features/checkout/pricing';
import type { OrderReceipt } from '@/features/checkout/types';
import type { LocalizedOrder } from '@/features/orders/types';
import type { PaymentDetails } from '@/features/payments/types';
import type { ErrorResponse } from '@/lib/types';

export interface OrderReceiptFailure {
  errorCode?: string;
}

interface UseOrderReceiptOptions {
  paymentIntentId: string | null;
  orderId: string | null;
}

export function useOrderReceipt({
  paymentIntentId,
  orderId,
}: UseOrderReceiptOptions) {
  const locale = useLocale();
  const [receipt, setReceipt] = useState<OrderReceipt | null>(null);
  const [paymentStatus, setPaymentStatus] = useState<string>();
  const [isLoading, setIsLoading] = useState(true);
  const [failure, setFailure] = useState<OrderReceiptFailure | null>(null);
  const [hasCheckedEmailAgain, setHasCheckedEmailAgain] = useState(false);

  useEffect(() => {
    const fetchOrderFromPayment = async () => {
      if (!paymentIntentId && !orderId) {
        setIsLoading(false);
        return;
      }

      try {
        const response = paymentIntentId
          ? await fetch(`/api/payments/${paymentIntentId}/confirm`, {
              method: 'POST',
            })
          : await fetch(`/api/orders/${orderId}?locale=${locale}`);
        if (response.ok) {
          if (paymentIntentId) {
            const paymentDetails: PaymentDetails = await response.json();
            setPaymentStatus(paymentDetails.status);
            setReceipt(paymentDetails.receipt);
          } else {
            const order: LocalizedOrder = await response.json();
            setReceipt(getOrderReceipt(order));
          }
        } else {
          const { errorCode }: ErrorResponse = await response.json();
          setFailure({ errorCode });
        }
      } catch (error) {
        console.error('Error fetching order details:', error);
        setFailure({});
      } finally {
        setIsLoading(false);
      }
    };

    void fetchOrderFromPayment();
  }, [paymentIntentId, orderId, locale]);

  const isConfirmationEmailPending =
    paymentStatus === 'succeeded' &&
    receipt !== null &&
    receipt.status !== 'PENDING' &&
    !receipt.isConfirmationEmailSent &&
    !hasCheckedEmailAgain;

  useEffect(() => {
    if (!paymentIntentId || !isConfirmationEmailPending) return;

    const checkEmailAgain = async () => {
      try {
        const response = await fetch(`/api/payments/${paymentIntentId}`);
        if (!response.ok) throw new Error('Failed to load the payment');
        const paymentDetails: PaymentDetails = await response.json();
        setReceipt(paymentDetails.receipt);
      } catch (error) {
        console.error('Error checking the confirmation email:', error);
      } finally {
        setHasCheckedEmailAgain(true);
      }
    };

    const timer = setTimeout(() => void checkEmailAgain(), 3_000);
    return () => clearTimeout(timer);
  }, [paymentIntentId, isConfirmationEmailPending]);

  return {
    receipt,
    paymentStatus,
    isLoading,
    failure,
    isConfirmationEmailPending,
  };
}
