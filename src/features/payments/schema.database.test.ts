import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { orders } from '@/features/orders/schema';
import { db } from '@/lib/drizzle';
import { createTestUser, resetDatabase } from '@/test/database/test-data';

import { payments, type PaymentInsert } from './schema';

vi.mock('server-only', () => ({}));

let orderId: string;

const createPayment = (overrides: Partial<PaymentInsert> = {}) =>
  db.insert(payments).values({
    orderId,
    provider: 'STRIPE',
    providerPaymentId: 'pi_1',
    amountCents: 2_140,
    ...overrides,
  });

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
});

describe('payments table', () => {
  test('records the same payment of a provider only once', async () => {
    await createPayment();

    await expect(createPayment()).rejects.toMatchObject(
      violation('payments_provider_payment_id_unique'),
    );
  });

  test.each([0, -1])('rejects an amount of %i cents', async (amountCents) => {
    await expect(createPayment({ amountCents })).rejects.toMatchObject(
      violation('payments_amount_cents_positive'),
    );
  });

  test('belongs to an order that exists', async () => {
    await expect(createPayment({ orderId: 'missing' })).rejects.toMatchObject(
      violation('payments_order_id_orders_id_fk'),
    );
  });

  test('keeps an order that was paid', async () => {
    await createPayment();

    await expect(
      db.delete(orders).where(eq(orders.id, orderId)),
    ).rejects.toMatchObject(violation('payments_order_id_orders_id_fk'));
  });
});
