import { beforeEach, expect, test, vi } from 'vitest';

import { orderRepository } from '@/features/orders/repository';
import { db } from '@/lib/drizzle';
import {
  buildTestOrder,
  buildTestOrderItem,
  createTestUser,
  resetDatabase,
} from '@/test/database/test-data';

import { paymentRepository } from './repository';
import { payments, type PaymentInsert } from './schema';

vi.mock('server-only', () => ({}));

beforeEach(resetDatabase);

test('the webhook and the success page save the same payment once', async () => {
  const customer = await createTestUser('USER');
  const order = await orderRepository.create(
    buildTestOrder({ userId: customer.id, items: [buildTestOrderItem()] }),
  );
  if (!order) throw new Error('The test order was not created');
  const payment: PaymentInsert = {
    orderId: order.id,
    provider: 'STRIPE',
    providerPaymentId: 'pi_1',
    amountCents: 2_650,
  };

  await Promise.all([
    paymentRepository.create(payment),
    paymentRepository.create(payment),
  ]);

  expect(await db.select().from(payments)).toMatchObject([payment]);
});
