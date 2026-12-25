import 'server-only';

import Stripe from 'stripe';

import { paypal } from '@/lib/paypal';
import { PayPalApiError } from '@/lib/paypal/errors';
import type { PayPalRefund } from '@/lib/paypal/types';
import { stripe } from '@/lib/stripe';

import { RefundRejectedError } from './errors';
import type { ProviderRefund, RefundToSend } from './types';

const STRIPE_REFUNDS_PER_PAGE = 100;

export function toStripeProviderRefund({
  id,
  status,
  failure_reason: failureReason,
}: Stripe.Refund): ProviderRefund {
  if (status === 'succeeded')
    return { providerRefundId: id, status: 'SUCCEEDED', failureReason: null };
  if (status === 'failed' || status === 'canceled')
    return {
      providerRefundId: id,
      status: 'FAILED',
      failureReason: failureReason ?? status,
    };
  return { providerRefundId: id, status: 'PENDING', failureReason: null };
}

const toPayPalProviderRefund = ({
  id,
  status,
}: PayPalRefund): ProviderRefund => {
  if (status === 'COMPLETED')
    return { providerRefundId: id, status: 'SUCCEEDED', failureReason: null };
  if (status === 'FAILED' || status === 'CANCELLED')
    return { providerRefundId: id, status: 'FAILED', failureReason: status };
  return { providerRefundId: id, status: 'PENDING', failureReason: null };
};

const requestStripeRefund = async ({
  id,
  attempt,
  amountCents,
  providerPaymentId,
  providerRefundId,
}: RefundToSend): Promise<ProviderRefund> => {
  if (providerRefundId) {
    const sentRefund = await stripe.refunds.retrieve(providerRefundId);
    return toStripeProviderRefund(sentRefund);
  }

  const { data: earlierRefunds } = await stripe.refunds.list({
    payment_intent: providerPaymentId,
    limit: STRIPE_REFUNDS_PER_PAGE,
  });
  const unrecordedRefund = earlierRefunds.find(
    ({ metadata, status }) =>
      metadata?.refundId === id && status !== 'failed' && status !== 'canceled',
  );
  if (unrecordedRefund) return toStripeProviderRefund(unrecordedRefund);

  const createdRefund = await stripe.refunds.create(
    {
      payment_intent: providerPaymentId,
      amount: amountCents,
      metadata: { refundId: id, attempt },
    },
    { idempotencyKey: `refund-${id}-${attempt}` },
  );
  return toStripeProviderRefund(createdRefund);
};

const requestPayPalRefund = async ({
  id,
  attempt,
  amountCents,
  providerPaymentId,
  providerRefundId,
}: RefundToSend): Promise<ProviderRefund> => {
  const paypalRefund = providerRefundId
    ? await paypal.getRefund(providerRefundId)
    : await paypal.refundCapture({
        captureId: providerPaymentId,
        amountCents,
        refundId: id,
        paypalRequestId: `refund-${id}-${attempt}`,
      });
  return toPayPalProviderRefund(paypalRefund);
};

export async function getPayPalProviderRefund(
  paypalRefundId: string,
): Promise<ProviderRefund> {
  const paypalRefund = await paypal.getRefund(paypalRefundId);
  return toPayPalProviderRefund(paypalRefund);
}

export async function requestProviderRefund(
  refund: RefundToSend,
): Promise<ProviderRefund> {
  try {
    const providerRefund =
      refund.provider === 'STRIPE'
        ? await requestStripeRefund(refund)
        : await requestPayPalRefund(refund);
    return providerRefund;
  } catch (error) {
    if (refund.providerRefundId) throw error;
    if (error instanceof Stripe.errors.StripeInvalidRequestError)
      throw new RefundRejectedError(
        error.message.replace(`[${error.requestId}] `, ''),
      );
    if (error instanceof PayPalApiError && error.isRejection)
      throw new RefundRejectedError(error.reason);
    throw error;
  }
}
