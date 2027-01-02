import Stripe from 'stripe';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { activityService } from '@/features/activity/service';
import type { Payment } from '@/features/payments/schema';
import { reportError } from '@/lib/error-alerts';
import { PayPalApiError } from '@/lib/paypal/errors';

import { RefundActionNotAllowedError, RefundNotFoundError } from './errors';
import { refundRepository } from './repository';
import { refundService } from './service';
import type { RefundWithPayment } from './types';

const { stripeRefunds, paypal } = vi.hoisted(() => ({
  stripeRefunds: { create: vi.fn(), list: vi.fn(), retrieve: vi.fn() },
  paypal: { refundCapture: vi.fn(), getRefund: vi.fn() },
}));

vi.mock('server-only', () => ({}));
vi.mock('@/features/activity/service', () => ({
  activityService: { record: vi.fn() },
}));
vi.mock('@/lib/stripe', () => ({ stripe: { refunds: stripeRefunds } }));
vi.mock('@/lib/paypal', () => ({ paypal }));
vi.mock('@/lib/error-alerts', () => ({ reportError: vi.fn() }));
vi.mock('./repository', () => ({
  refundRepository: {
    findByOrder: vi.fn(),
    findUnfinished: vi.fn(),
    findById: vi.fn(),
    findByProviderRefundId: vi.fn(),
    createFromDashboard: vi.fn(),
    replaceFailedAttempt: vi.fn(),
    recordProviderRefund: vi.fn(),
    recordRejection: vi.fn(),
    restart: vi.fn(),
    completeByHand: vi.fn(),
  },
}));

const buildRefund = (
  overrides: Partial<RefundWithPayment> = {},
): RefundWithPayment => ({
  id: 'refund-1',
  orderId: 'order-1',
  returnRequestId: 'return-1',
  paymentId: 'payment-1',
  amountCents: 2650,
  status: 'PENDING',
  attempt: 1,
  providerRefundId: null,
  failureReason: null,
  createdAt: new Date('2026-01-03T00:00:00Z'),
  updatedAt: new Date('2026-01-03T00:00:00Z'),
  payment: { provider: 'STRIPE', providerPaymentId: 'pi_1' },
  ...overrides,
});

const storedPayment: Payment = {
  id: 'payment-1',
  orderId: 'order-1',
  provider: 'STRIPE',
  providerPaymentId: 'pi_1',
  amountCents: 2650,
  createdAt: new Date('2026-01-01T00:00:00Z'),
  updatedAt: new Date('2026-01-01T00:00:00Z'),
};

const paypalPayment = {
  provider: 'PAYPAL',
  providerPaymentId: 'capture-1',
} as const;

const stubRefund = (overrides: Partial<RefundWithPayment> = {}) =>
  vi
    .mocked(refundRepository.findById)
    .mockResolvedValue(buildRefund(overrides));

const rejection = new Stripe.errors.StripeInvalidRequestError({
  type: 'invalid_request_error',
  message: 'Charge has already been refunded.',
  requestId: 'req_1',
});

beforeEach(() => {
  vi.clearAllMocks();
  stubRefund();
  stripeRefunds.list.mockResolvedValue({ data: [] });
  stripeRefunds.create.mockResolvedValue({
    id: 're_1',
    status: 'succeeded',
    failure_reason: null,
  });
});

describe('refundService.send through Stripe', () => {
  test('refunds only the requested amount with its own idempotency key', async () => {
    await refundService.send('refund-1');

    expect(stripeRefunds.create).toHaveBeenCalledExactlyOnceWith(
      {
        payment_intent: 'pi_1',
        amount: 2650,
        metadata: { refundId: 'refund-1', attempt: 1 },
      },
      { idempotencyKey: 'refund-refund-1-1' },
    );
    expect(refundRepository.recordProviderRefund).toHaveBeenCalledWith({
      id: 'refund-1',
      attempt: 1,
      providerRefundId: 're_1',
      status: 'SUCCEEDED',
      failureReason: null,
    });
    expect(reportError).not.toHaveBeenCalled();
  });

  test('finds a refund that Stripe created but never got recorded', async () => {
    stripeRefunds.list.mockResolvedValue({
      data: [
        { id: 're_other', status: 'succeeded', metadata: { refundId: 'x' } },
        { id: 're_old', status: 'failed', metadata: { refundId: 'refund-1' } },
        {
          id: 're_lost',
          status: 'pending',
          failure_reason: null,
          metadata: { refundId: 'refund-1' },
        },
      ],
    });

    await refundService.send('refund-1');

    expect(stripeRefunds.create).not.toHaveBeenCalled();
    expect(refundRepository.recordProviderRefund).toHaveBeenCalledWith(
      expect.objectContaining({
        providerRefundId: 're_lost',
        status: 'PENDING',
      }),
    );
  });

  test('keeps the reason when Stripe rejects the refund', async () => {
    stripeRefunds.create.mockRejectedValue(rejection);

    await expect(refundService.send('refund-1')).resolves.toMatchObject({
      id: 'refund-1',
    });

    expect(refundRepository.recordRejection).toHaveBeenCalledWith({
      id: 'refund-1',
      attempt: 1,
      failureReason: 'Charge has already been refunded.',
    });
    expect(reportError).toHaveBeenCalledOnce();
  });

  test('leaves the refund open when nobody knows whether it was sent', async () => {
    stripeRefunds.create.mockRejectedValue(
      new Stripe.errors.StripeConnectionError({ type: 'api_error' }),
    );

    await refundService.send('refund-1');

    expect(refundRepository.recordRejection).not.toHaveBeenCalled();
    expect(refundRepository.recordProviderRefund).not.toHaveBeenCalled();
    expect(reportError).toHaveBeenCalledOnce();
  });

  test('asks about a refund that was already sent instead of sending it again', async () => {
    stubRefund({ providerRefundId: 're_1' });
    stripeRefunds.retrieve.mockResolvedValue({
      id: 're_1',
      status: 'failed',
      failure_reason: 'expired_or_canceled_card',
    });

    await refundService.send('refund-1');

    expect(stripeRefunds.create).not.toHaveBeenCalled();
    expect(refundRepository.recordProviderRefund).toHaveBeenCalledWith(
      expect.objectContaining({
        status: 'FAILED',
        failureReason: 'expired_or_canceled_card',
      }),
    );
  });

  test('does not fail a sent refund because its status could not be read', async () => {
    stubRefund({ providerRefundId: 're_1' });
    stripeRefunds.retrieve.mockRejectedValue(rejection);

    await refundService.send('refund-1');

    expect(refundRepository.recordRejection).not.toHaveBeenCalled();
  });

  test.each([
    { reason: 'it already finished', refund: { status: 'SUCCEEDED' as const } },
    { reason: 'it has no online payment', refund: { payment: null } },
  ])('sends nothing when $reason', async ({ refund }) => {
    stubRefund(refund);

    await refundService.send('refund-1');

    expect(stripeRefunds.list).not.toHaveBeenCalled();
    expect(stripeRefunds.create).not.toHaveBeenCalled();
  });
});

describe('refundService.send through PayPal', () => {
  beforeEach(() => stubRefund({ payment: paypalPayment, attempt: 2 }));

  test.each([
    { paypalStatus: 'COMPLETED', status: 'SUCCEEDED', failureReason: null },
    { paypalStatus: 'PENDING', status: 'PENDING', failureReason: null },
    { paypalStatus: 'FAILED', status: 'FAILED', failureReason: 'FAILED' },
    { paypalStatus: 'CANCELLED', status: 'FAILED', failureReason: 'CANCELLED' },
  ])(
    'records $paypalStatus as $status',
    async ({ paypalStatus, status, failureReason }) => {
      paypal.refundCapture.mockResolvedValue({
        id: 'paypal-refund-1',
        status: paypalStatus,
      });

      await refundService.send('refund-1');

      expect(paypal.refundCapture).toHaveBeenCalledExactlyOnceWith({
        captureId: 'capture-1',
        amountCents: 2650,
        refundId: 'refund-1',
        paypalRequestId: 'refund-refund-1-2',
      });
      expect(refundRepository.recordProviderRefund).toHaveBeenCalledWith({
        id: 'refund-1',
        attempt: 2,
        providerRefundId: 'paypal-refund-1',
        status,
        failureReason,
      });
    },
  );

  test('asks about a refund that was already sent', async () => {
    stubRefund({ payment: paypalPayment, providerRefundId: 'paypal-refund-1' });
    paypal.getRefund.mockResolvedValue({
      id: 'paypal-refund-1',
      status: 'COMPLETED',
    });

    await refundService.send('refund-1');

    expect(paypal.getRefund).toHaveBeenCalledWith('paypal-refund-1');
    expect(paypal.refundCapture).not.toHaveBeenCalled();
  });

  test.each([
    { status: 422, rejections: 1 },
    { status: 503, rejections: 0 },
  ])(
    'tells a rejection from an outage: $status',
    async ({ status, rejections }) => {
      paypal.refundCapture.mockRejectedValue(
        new PayPalApiError('Failed', { status, reason: 'Too late to refund' }),
      );

      await refundService.send('refund-1');

      expect(refundRepository.recordRejection).toHaveBeenCalledTimes(
        rejections,
      );
    },
  );
});

describe('refundService.applyAction', () => {
  const retry = () =>
    refundService.applyAction('refund-1', { action: 'RETRY' }, 'staff-1');
  const markAsRefunded = () =>
    refundService.applyAction(
      'refund-1',
      { action: 'MARK_AS_REFUNDED' },
      'staff-1',
    );

  test('starts a new attempt for a refund that failed', async () => {
    vi.mocked(refundRepository.findById)
      .mockResolvedValueOnce(buildRefund({ status: 'FAILED' }))
      .mockResolvedValueOnce(buildRefund({ attempt: 2 }))
      .mockResolvedValue(buildRefund({ attempt: 2, status: 'SUCCEEDED' }));

    await expect(retry()).resolves.toMatchObject({ status: 'SUCCEEDED' });

    expect(refundRepository.restart).toHaveBeenCalledWith('refund-1');
    expect(stripeRefunds.create).toHaveBeenCalledExactlyOnceWith(
      expect.anything(),
      { idempotencyKey: 'refund-refund-1-2' },
    );
  });

  test('repeats the same attempt when its result is unknown', async () => {
    await retry();

    expect(refundRepository.restart).not.toHaveBeenCalled();
    expect(stripeRefunds.create).toHaveBeenCalledExactlyOnceWith(
      expect.anything(),
      { idempotencyKey: 'refund-refund-1-1' },
    );
  });

  test.each([
    { reason: 'finished', refund: { status: 'SUCCEEDED' as const } },
    { reason: 'made by hand', refund: { payment: null } },
  ])('does not send again a refund that is $reason', async ({ refund }) => {
    stubRefund(refund);

    await expect(retry()).rejects.toThrow(RefundActionNotAllowedError);
    expect(stripeRefunds.create).not.toHaveBeenCalled();
  });

  test('records the money that staff gave back by hand', async () => {
    stubRefund({ payment: null });
    vi.mocked(refundRepository.completeByHand).mockResolvedValue(buildRefund());

    await markAsRefunded();

    expect(refundRepository.completeByHand).toHaveBeenCalledWith('refund-1');
    expect(activityService.record).toHaveBeenCalledExactlyOnceWith({
      action: 'REFUND_MARKED_AS_REFUNDED',
      staffId: 'staff-1',
      entityId: buildRefund().orderId,
      newValue: buildRefund().amountCents,
    });
    expect(stripeRefunds.create).not.toHaveBeenCalled();
  });

  test('does not close by hand a refund that changed in the meantime', async () => {
    vi.mocked(refundRepository.completeByHand).mockResolvedValue(undefined);

    await expect(markAsRefunded()).rejects.toThrow(RefundActionNotAllowedError);
  });

  test('explains that the refund does not exist', async () => {
    vi.mocked(refundRepository.findById).mockResolvedValue(undefined);

    await expect(retry()).rejects.toThrow(RefundNotFoundError);
  });
});

describe('refundService.recordPayPalRefund', () => {
  test('records a refund that failed later with the state PayPal reports now', async () => {
    vi.mocked(refundRepository.findByProviderRefundId).mockResolvedValue(
      buildRefund({ status: 'SUCCEEDED', attempt: 2 }),
    );
    vi.mocked(refundRepository.recordProviderRefund).mockResolvedValue(
      buildRefund({ status: 'FAILED' }),
    );
    paypal.getRefund.mockResolvedValue({
      id: 'paypal-refund-1',
      status: 'FAILED',
    });

    await refundService.recordPayPalRefund('paypal-refund-1', undefined);

    expect(refundRepository.recordProviderRefund).toHaveBeenCalledWith({
      id: 'refund-1',
      attempt: 2,
      providerRefundId: 'paypal-refund-1',
      status: 'FAILED',
      failureReason: 'FAILED',
    });
    expect(reportError).toHaveBeenCalledOnce();
  });

  test('records a refund made in the PayPal dashboard', async () => {
    vi.mocked(refundRepository.findByProviderRefundId).mockResolvedValue(
      undefined,
    );
    vi.mocked(refundRepository.findById).mockResolvedValue(undefined);
    vi.mocked(refundRepository.replaceFailedAttempt).mockResolvedValue(
      undefined,
    );
    vi.mocked(refundRepository.createFromDashboard).mockResolvedValue(
      buildRefund({ id: 'refund-9' }),
    );
    paypal.getRefund.mockResolvedValue({
      id: 'paypal-refund-9',
      status: 'COMPLETED',
      amountCents: 1000,
      customId: 'order-1.signature',
    });

    await refundService.recordPayPalRefund('paypal-refund-9', storedPayment);

    expect(refundRepository.createFromDashboard).toHaveBeenCalledWith({
      orderId: 'order-1',
      paymentId: 'payment-1',
      amountCents: 1000,
      providerRefundId: 'paypal-refund-9',
    });
    expect(refundRepository.recordProviderRefund).toHaveBeenCalledWith({
      id: 'refund-9',
      attempt: 1,
      providerRefundId: 'paypal-refund-9',
      status: 'SUCCEEDED',
      failureReason: null,
    });
  });

  test('does not repeat a refund of the store whose answer has not arrived yet', async () => {
    vi.mocked(refundRepository.findByProviderRefundId).mockResolvedValue(
      undefined,
    );
    paypal.getRefund.mockResolvedValue({
      id: 'paypal-refund-1',
      status: 'COMPLETED',
      amountCents: 2650,
      customId: 'refund-1',
    });

    await refundService.recordPayPalRefund('paypal-refund-1', storedPayment);

    expect(refundRepository.findById).toHaveBeenCalledWith('refund-1');
    expect(refundRepository.replaceFailedAttempt).not.toHaveBeenCalled();
    expect(refundRepository.createFromDashboard).not.toHaveBeenCalled();
  });

  test('ignores a refund of a payment that is not from the store', async () => {
    vi.mocked(refundRepository.findByProviderRefundId).mockResolvedValue(
      undefined,
    );

    await refundService.recordPayPalRefund('paypal-refund-9', undefined);

    expect(paypal.getRefund).not.toHaveBeenCalled();
    expect(refundRepository.recordProviderRefund).not.toHaveBeenCalled();
  });
});

describe('refundService.recordStripeRefund', () => {
  const stripeRefund = (overrides: Partial<Stripe.Refund>) =>
    ({
      id: 're_1',
      status: 'failed',
      failure_reason: 'lost_or_stolen_card',
      metadata: { refundId: 'refund-1', attempt: '2' },
      ...overrides,
    }) as never;

  test('records a refund that failed later and alerts about it', async () => {
    vi.mocked(refundRepository.recordProviderRefund).mockResolvedValue(
      buildRefund({ status: 'FAILED' }),
    );

    await refundService.recordStripeRefund(stripeRefund({}), storedPayment);

    expect(refundRepository.createFromDashboard).not.toHaveBeenCalled();

    expect(refundRepository.recordProviderRefund).toHaveBeenCalledWith({
      id: 'refund-1',
      attempt: 2,
      providerRefundId: 're_1',
      status: 'FAILED',
      failureReason: 'lost_or_stolen_card',
    });
    expect(reportError).toHaveBeenCalledWith(
      expect.stringContaining('lost_or_stolen_card'),
    );
  });

  test('puts a refund made in the Stripe dashboard in the place of the one that failed', async () => {
    vi.mocked(refundRepository.findByProviderRefundId).mockResolvedValue(
      undefined,
    );
    vi.mocked(refundRepository.replaceFailedAttempt).mockResolvedValue(
      buildRefund({ attempt: 2 }),
    );

    await refundService.recordStripeRefund(
      stripeRefund({ status: 'succeeded', amount: 2650, metadata: {} }),
      storedPayment,
    );

    expect(refundRepository.createFromDashboard).not.toHaveBeenCalled();
    expect(refundRepository.recordProviderRefund).toHaveBeenCalledWith({
      id: 'refund-1',
      attempt: 2,
      providerRefundId: 're_1',
      status: 'SUCCEEDED',
      failureReason: null,
    });
  });

  test('ignores a refund of a payment that is not from the store', async () => {
    await refundService.recordStripeRefund(
      stripeRefund({ metadata: {} }),
      undefined,
    );

    expect(refundRepository.recordProviderRefund).not.toHaveBeenCalled();
  });
});
