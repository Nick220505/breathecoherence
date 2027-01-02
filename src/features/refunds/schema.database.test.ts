import { beforeEach, describe, expect, test, vi } from 'vitest';

import { orders } from '@/features/orders/schema';
import { returnRequests } from '@/features/returns/schema';
import { db } from '@/lib/drizzle';
import { createTestUser, resetDatabase } from '@/test/database/test-data';

import { refunds } from './schema';

vi.mock('server-only', () => ({}));

let orderId: string;
let returnRequestId: string;

const createRefund = async (
  overrides: Partial<typeof refunds.$inferInsert> = {},
) => {
  const [refund] = await db
    .insert(refunds)
    .values({ orderId, amountCents: 2_140, ...overrides })
    .returning();
  return refund;
};

const violation = (constraint: string) => ({
  cause: { constraint_name: constraint },
});

beforeEach(async () => {
  await resetDatabase();
  const { id: userId } = await createTestUser('USER');
  const [order] = await db
    .insert(orders)
    .values({ userId, totalCents: 2_140 })
    .returning();
  orderId = order.id;
  const [returnRequest] = await db
    .insert(returnRequests)
    .values({
      latestForOrderId: orderId,
      requesterId: userId,
      reason: 'It arrived broken',
    })
    .returning();
  returnRequestId = returnRequest.id;
});

describe('refunds table', () => {
  test('starts as the first attempt of a refund that was not sent', async () => {
    expect(await createRefund()).toMatchObject({
      status: 'PENDING',
      attempt: 1,
      providerRefundId: null,
      paymentId: null,
    });
  });

  test('refunds each return only once', async () => {
    await createRefund({ returnRequestId });

    await expect(createRefund({ returnRequestId })).rejects.toMatchObject(
      violation('refunds_return_request_id_unique'),
    );
  });

  test('records the same refund of a provider only once', async () => {
    await createRefund({ providerRefundId: 're_1' });

    await expect(
      createRefund({ providerRefundId: 're_1' }),
    ).rejects.toMatchObject(violation('refunds_provider_refund_id_unique'));
  });

  test('allows several refunds of one order without a return', async () => {
    await createRefund();
    await createRefund();

    expect(await db.$count(refunds)).toBe(2);
  });

  test.each([0, -1])('rejects an amount of %i cents', async (amountCents) => {
    await expect(createRefund({ amountCents })).rejects.toMatchObject(
      violation('refunds_amount_cents_positive'),
    );
  });
});
