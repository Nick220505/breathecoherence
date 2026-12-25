import { beforeEach, describe, expect, test, vi } from 'vitest';

import { orderRepository } from '@/features/orders/repository';
import { paymentRepository } from '@/features/payments/repository';
import { db } from '@/lib/drizzle';
import {
  buildTestOrder,
  buildTestOrderItem,
  createTestUser,
  requireOrder,
  resetDatabase,
} from '@/test/database/test-data';

import { refundRepository } from './repository';
import { refunds } from './schema';
import type { DashboardRefundInsert, ProviderRefundUpdate } from './types';

vi.mock('server-only', () => ({}));

const createRefund = async ({ isPaidOnline = true } = {}): Promise<string> => {
  const customer = await createTestUser('USER');
  const order = requireOrder(
    await orderRepository.create(
      buildTestOrder({ userId: customer.id, items: [buildTestOrderItem()] }),
    ),
  );
  if (isPaidOnline)
    await paymentRepository.create({
      orderId: order.id,
      provider: 'STRIPE',
      providerPaymentId: `pi_${order.id}`,
      amountCents: 2_650,
    });
  await orderRepository.recordPaymentWithoutStock(order.id);
  const cancellation = await orderRepository.cancelUnfulfilledPayment(order.id);
  if (!cancellation?.refundId) throw new Error('The test refund is missing');
  return cancellation.refundId;
};

const succeeded = (id: string, attempt = 1): ProviderRefundUpdate => ({
  id,
  attempt,
  providerRefundId: 're_1',
  status: 'SUCCEEDED',
  failureReason: null,
});

beforeEach(resetDatabase);

describe('recording the answer of the provider', () => {
  test('the same answer received twice at once is recorded once', async () => {
    const id = await createRefund();

    const records = await Promise.all([
      refundRepository.recordProviderRefund(succeeded(id)),
      refundRepository.recordProviderRefund(succeeded(id)),
    ]);

    expect(records.filter(Boolean)).toHaveLength(1);
    expect(await refundRepository.findUnfinished()).toEqual([]);
  });

  test('a refund that the bank returns later is failed again', async () => {
    const id = await createRefund();
    await refundRepository.recordProviderRefund(succeeded(id));

    await refundRepository.recordProviderRefund({
      ...succeeded(id),
      status: 'FAILED',
      failureReason: 'expired_or_canceled_card',
    });

    expect(await refundRepository.findUnfinished()).toMatchObject([
      { id, status: 'FAILED', failureReason: 'expired_or_canceled_card' },
    ]);
  });

  test('a late answer about an earlier attempt changes nothing', async () => {
    const id = await createRefund();
    await refundRepository.recordRejection({
      id,
      attempt: 1,
      failureReason: 'Insufficient funds',
    });
    await refundRepository.restart(id);

    await refundRepository.recordRejection({
      id,
      attempt: 1,
      failureReason: 'Insufficient funds',
    });
    await expect(
      refundRepository.recordProviderRefund({
        ...succeeded(id, 1),
        status: 'FAILED',
        failureReason: 'canceled',
      }),
    ).resolves.toBeUndefined();

    expect(await refundRepository.findById(id)).toMatchObject({
      status: 'PENDING',
      attempt: 2,
      failureReason: null,
    });
  });

  test('a refund in process at the provider needs nothing from the staff', async () => {
    const id = await createRefund();

    expect(await refundRepository.findUnfinished()).toHaveLength(1);
    await refundRepository.recordProviderRefund({
      ...succeeded(id),
      status: 'PENDING',
    });

    expect(await refundRepository.findUnfinished()).toEqual([]);
  });
});

describe('finding the refund of a provider', () => {
  test('finds only the refund that was sent with that id', async () => {
    const id = await createRefund();
    await refundRepository.recordProviderRefund(succeeded(id));

    await expect(
      refundRepository.findByProviderRefundId('re_1'),
    ).resolves.toMatchObject({ id });
    await expect(
      refundRepository.findByProviderRefundId('re_2'),
    ).resolves.toBeUndefined();
  });
});

describe('recording a refund made in the dashboard of the provider', () => {
  const getDashboardRefund = async (
    id: string,
    overrides: Partial<DashboardRefundInsert> = {},
  ): Promise<DashboardRefundInsert> => {
    const refund = await refundRepository.findById(id);
    if (!refund?.paymentId) throw new Error('The test payment is missing');
    return {
      orderId: refund.orderId,
      paymentId: refund.paymentId,
      amountCents: refund.amountCents,
      providerRefundId: 're_dashboard',
      ...overrides,
    };
  };

  const reject = (id: string) =>
    refundRepository.recordRejection({
      id,
      attempt: 1,
      failureReason: 'Insufficient funds',
    });

  test('the same refund received twice at once is saved once', async () => {
    const id = await createRefund();
    const dashboardRefund = await getDashboardRefund(id, {
      amountCents: 1_000,
    });

    const created = await Promise.all([
      refundRepository.createFromDashboard(dashboardRefund),
      refundRepository.createFromDashboard(dashboardRefund),
    ]);

    expect(created.filter(Boolean)).toHaveLength(1);
    expect(
      await refundRepository.findByOrder(dashboardRefund.orderId),
    ).toHaveLength(2);
  });

  test('the same refund received twice at once replaces the failed one once', async () => {
    const id = await createRefund();
    await reject(id);
    const dashboardRefund = await getDashboardRefund(id);

    const replaced = await Promise.all([
      refundRepository.replaceFailedAttempt(dashboardRefund),
      refundRepository.replaceFailedAttempt(dashboardRefund),
    ]);

    expect(replaced.filter(Boolean)).toMatchObject([
      { id, attempt: 2, status: 'PENDING', failureReason: null },
    ]);
    await expect(
      refundRepository.createFromDashboard(dashboardRefund),
    ).resolves.toBeUndefined();
  });

  test('one refund never replaces two that failed', async () => {
    const id = await createRefund();
    await reject(id);
    const dashboardRefund = await getDashboardRefund(id);
    const { orderId, paymentId, amountCents } = dashboardRefund;
    await db
      .insert(refunds)
      .values({ orderId, paymentId, amountCents, status: 'FAILED' });

    await refundRepository.replaceFailedAttempt(dashboardRefund);

    await expect(
      refundRepository.replaceFailedAttempt(dashboardRefund),
    ).resolves.toBeUndefined();
    expect(await refundRepository.findUnfinished()).toHaveLength(1);
  });

  test('a refund of another amount leaves the failed one open', async () => {
    const id = await createRefund();
    await reject(id);

    await expect(
      refundRepository.replaceFailedAttempt(
        await getDashboardRefund(id, { amountCents: 1 }),
      ),
    ).resolves.toBeUndefined();
    expect(await refundRepository.findUnfinished()).toMatchObject([
      { id, status: 'FAILED' },
    ]);
  });
});

describe('finishing a refund', () => {
  test('two people who retry at once start one new attempt', async () => {
    const id = await createRefund();
    await refundRepository.recordRejection({
      id,
      attempt: 1,
      failureReason: 'Insufficient funds',
    });

    const retries = await Promise.all([
      refundRepository.restart(id),
      refundRepository.restart(id),
    ]);

    expect(retries.filter(Boolean)).toMatchObject([
      { status: 'PENDING', attempt: 2 },
    ]);
  });

  test('retrying and giving the money back by hand at once never does both', async () => {
    const id = await createRefund();
    await refundRepository.recordRejection({
      id,
      attempt: 1,
      failureReason: 'Insufficient funds',
    });

    const outcomes = await Promise.all([
      refundRepository.restart(id),
      refundRepository.completeByHand(id),
    ]);

    expect(outcomes.filter(Boolean)).toHaveLength(1);
  });

  test('money given back by hand can no longer be sent by the provider', async () => {
    const id = await createRefund({ isPaidOnline: false });

    const completions = await Promise.all([
      refundRepository.completeByHand(id),
      refundRepository.completeByHand(id),
    ]);

    expect(completions.filter(Boolean)).toHaveLength(1);
    await expect(refundRepository.restart(id)).resolves.toBeUndefined();
    expect(await db.select().from(refunds)).toMatchObject([
      { status: 'SUCCEEDED', paymentId: null, providerRefundId: null },
    ]);
  });

  test('a refund that the provider may still send cannot be closed by hand', async () => {
    const id = await createRefund();

    await expect(refundRepository.completeByHand(id)).resolves.toBeUndefined();
  });
});
