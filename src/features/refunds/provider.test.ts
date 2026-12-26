import Stripe from 'stripe';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { PayPalApiError } from '@/lib/paypal/errors';

import { RefundRejectedError } from './errors';
import {
  requestProviderRefund,
  toPayPalProviderRefund,
  toStripeProviderRefund,
} from './provider';
import type { RefundToSend } from './types';

const { stripeRefunds, paypal } = vi.hoisted(() => ({
  stripeRefunds: { create: vi.fn(), list: vi.fn(), retrieve: vi.fn() },
  paypal: { refundCapture: vi.fn(), getRefund: vi.fn() },
}));

vi.mock('server-only', () => ({}));
vi.mock('@/lib/stripe', () => ({ stripe: { refunds: stripeRefunds } }));
vi.mock('@/lib/paypal', () => ({ paypal }));

const cardRefund: RefundToSend = {
  id: 'refund-1',
  orderId: 'order-1',
  amountCents: 2_140,
  attempt: 2,
  providerRefundId: null,
  provider: 'STRIPE',
  providerPaymentId: 'pi_1',
};
const paypalRefund: RefundToSend = {
  ...cardRefund,
  provider: 'PAYPAL',
  providerPaymentId: 'CAPTURE-1',
};

const buildStripeRefund = (overrides: Partial<Stripe.Refund> = {}) =>
  ({
    id: 're_1',
    status: 'succeeded',
    metadata: {},
    ...overrides,
  }) as Stripe.Refund;

const buildStripeRejection = () =>
  new Stripe.errors.StripeInvalidRequestError({
    type: 'invalid_request_error',
    message: 'Charge has already been refunded.',
    requestId: 'req_1',
  });

const succeeded = {
  providerRefundId: 're_1',
  status: 'SUCCEEDED',
  failureReason: null,
};

beforeEach(() => {
  vi.resetAllMocks();
  stripeRefunds.list.mockResolvedValue({ data: [] });
  stripeRefunds.create.mockResolvedValue(buildStripeRefund());
  paypal.refundCapture.mockResolvedValue({
    id: 'REFUND-1',
    status: 'COMPLETED',
  });
});

describe('the state of a refund', () => {
  test.each([
    { answer: { status: 'succeeded' }, status: 'SUCCEEDED', reason: null },
    { answer: { status: 'pending' }, status: 'PENDING', reason: null },
    { answer: { status: 'requires_action' }, status: 'PENDING', reason: null },
    { answer: { status: null }, status: 'PENDING', reason: null },
    { answer: { status: 'canceled' }, status: 'FAILED', reason: 'canceled' },
    {
      answer: {
        status: 'failed',
        failure_reason: 'expired_or_canceled_card',
      },
      status: 'FAILED',
      reason: 'expired_or_canceled_card',
    },
  ])(
    'at Stripe, $answer.status means $status',
    ({ answer, status, reason }) => {
      expect(toStripeProviderRefund(buildStripeRefund(answer))).toEqual({
        providerRefundId: 're_1',
        status,
        failureReason: reason,
      });
    },
  );

  test.each([
    { answer: 'COMPLETED', status: 'SUCCEEDED', reason: null },
    { answer: 'PENDING', status: 'PENDING', reason: null },
    { answer: 'FAILED', status: 'FAILED', reason: 'FAILED' },
    { answer: 'CANCELLED', status: 'FAILED', reason: 'CANCELLED' },
  ])('at PayPal, $answer means $status', ({ answer, status, reason }) => {
    expect(
      toPayPalProviderRefund({
        id: 'REFUND-1',
        status: answer,
        amountCents: undefined,
        customId: undefined,
      }),
    ).toEqual({ providerRefundId: 'REFUND-1', status, failureReason: reason });
  });
});

describe('refunding a card payment', () => {
  test('sends the refund with a key that avoids paying it twice', async () => {
    expect(await requestProviderRefund(cardRefund)).toEqual(succeeded);

    expect(stripeRefunds.create).toHaveBeenCalledExactlyOnceWith(
      {
        payment_intent: 'pi_1',
        amount: 2_140,
        metadata: { refundId: 'refund-1', attempt: 2 },
      },
      { idempotencyKey: 'refund-refund-1-2' },
    );
  });

  test('only checks a refund that Stripe already knows', async () => {
    stripeRefunds.retrieve.mockResolvedValue(buildStripeRefund());

    expect(
      await requestProviderRefund({ ...cardRefund, providerRefundId: 're_1' }),
    ).toEqual(succeeded);
    expect(stripeRefunds.retrieve).toHaveBeenCalledExactlyOnceWith('re_1');
    expect(stripeRefunds.create).not.toHaveBeenCalled();
  });

  test('finds the refund that was sent but never saved', async () => {
    stripeRefunds.list.mockResolvedValue({
      data: [
        buildStripeRefund({ id: 're_other', metadata: { refundId: 'other' } }),
        buildStripeRefund({ id: 're_none', metadata: null }),
        buildStripeRefund({
          id: 're_lost',
          status: 'pending',
          metadata: { refundId: 'refund-1' },
        }),
      ],
    });

    expect(await requestProviderRefund(cardRefund)).toMatchObject({
      providerRefundId: 're_lost',
      status: 'PENDING',
    });
    expect(stripeRefunds.create).not.toHaveBeenCalled();
  });

  test.each(['failed', 'canceled'])(
    'sends it again when the earlier refund is %s',
    async (status) => {
      stripeRefunds.list.mockResolvedValue({
        data: [
          buildStripeRefund({ status, metadata: { refundId: 'refund-1' } }),
        ],
      });

      await requestProviderRefund(cardRefund);

      expect(stripeRefunds.create).toHaveBeenCalledOnce();
    },
  );

  test('explains a rejection without the id of the request', async () => {
    stripeRefunds.create.mockRejectedValue(buildStripeRejection());

    const error: unknown = await requestProviderRefund(cardRefund).catch(
      (refundError: unknown) => refundError,
    );

    expect(error).toBeInstanceOf(RefundRejectedError);
    expect(error).toMatchObject({
      reason: 'Charge has already been refunded.',
    });
  });
});

describe('refunding a PayPal payment', () => {
  test('sends the refund with a key that avoids paying it twice', async () => {
    expect(await requestProviderRefund(paypalRefund)).toEqual({
      ...succeeded,
      providerRefundId: 'REFUND-1',
    });

    expect(paypal.refundCapture).toHaveBeenCalledExactlyOnceWith({
      captureId: 'CAPTURE-1',
      amountCents: 2_140,
      refundId: 'refund-1',
      paypalRequestId: 'refund-refund-1-2',
    });
    expect(stripeRefunds.create).not.toHaveBeenCalled();
  });

  test('only checks a refund that PayPal already knows', async () => {
    paypal.getRefund.mockResolvedValue({ id: 'REFUND-1', status: 'PENDING' });

    expect(
      await requestProviderRefund({
        ...paypalRefund,
        providerRefundId: 'REFUND-1',
      }),
    ).toMatchObject({ status: 'PENDING' });
    expect(paypal.getRefund).toHaveBeenCalledExactlyOnceWith('REFUND-1');
    expect(paypal.refundCapture).not.toHaveBeenCalled();
  });

  test('explains a rejection with the reason of PayPal', async () => {
    paypal.refundCapture.mockRejectedValue(
      new PayPalApiError('Failed', { status: 422, reason: 'Too old' }),
    );

    await expect(requestProviderRefund(paypalRefund)).rejects.toEqual(
      new RefundRejectedError('Too old'),
    );
  });
});

describe('an error that may be temporary', () => {
  test.each([
    { name: 'Stripe is down', error: new Error('Timeout') },
    {
      name: 'PayPal is down',
      error: new PayPalApiError('Failed', { status: 503 }),
    },
  ])('is not a rejection when $name', async ({ error }) => {
    stripeRefunds.create.mockRejectedValue(error);

    await expect(requestProviderRefund(cardRefund)).rejects.toBe(error);
  });

  test('is not a rejection while an earlier refund is being checked', async () => {
    const error = buildStripeRejection();
    stripeRefunds.retrieve.mockRejectedValue(error);

    await expect(
      requestProviderRefund({ ...cardRefund, providerRefundId: 're_1' }),
    ).rejects.toBe(error);
  });
});
