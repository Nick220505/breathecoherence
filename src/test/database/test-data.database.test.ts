import { beforeEach, describe, expect, test, vi } from 'vitest';

import { users } from '@/features/auth/schema';
import { categories } from '@/features/categories/schema';
import { orders } from '@/features/orders/schema';
import { products } from '@/features/products/schema';
import { db } from '@/lib/drizzle';

import {
  buildTestOrder,
  buildTestOrderItem,
  createTestProduct,
  createTestUser,
  requireOrder,
  resetDatabase,
} from './test-data';

vi.mock('server-only', () => ({}));

const createOrder = async () => {
  const { id: userId } = await createTestUser('USER');
  const [order] = await db
    .insert(orders)
    .values({ userId, totalCents: 2_650 })
    .returning();
  return order;
};

beforeEach(resetDatabase);

describe('test data', () => {
  test('every test starts without people, products or orders', async () => {
    await createTestProduct();
    await createOrder();

    await resetDatabase();

    for (const table of [users, categories, products, orders])
      expect(await db.$count(table)).toBe(0);
  });

  test('people and products can be created many times', async () => {
    const people = [
      await createTestUser('ADMIN'),
      await createTestUser('ADMIN'),
    ];
    await createTestProduct();
    const cube = await createTestProduct({ name: 'Cube', stock: 3 });

    expect(people[0].email).not.toBe(people[1].email);
    expect(people.map(({ role }) => role)).toEqual(['ADMIN', 'ADMIN']);
    expect(cube).toMatchObject({ name: 'Cube', stock: 3 });
  });

  test('the total of an order is the price of its product plus the tax', () => {
    const item = buildTestOrderItem();
    const order = buildTestOrder({ userId: 'user-1', items: [item] });

    expect(order.totalCents).toBe(item.priceCents + item.taxCents);
    expect(order.stateTaxCents).toBe(item.taxCents);
    expect(
      buildTestOrder({
        userId: 'user-1',
        items: [],
        paymentMethod: 'PHYSICAL',
      }),
    ).toMatchObject({ paymentMethod: 'PHYSICAL', items: [] });
  });

  test('an order that was not created stops the test', async () => {
    const order = await createOrder();

    expect(requireOrder(order)).toBe(order);
    expect(() => requireOrder(undefined)).toThrow('was not created');
    expect(() => requireOrder('too-many-reservations')).toThrow(
      'was not created',
    );
  });
});
