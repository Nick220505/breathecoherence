import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import type { User } from '@/features/auth/schema';
import { products } from '@/features/products/schema';
import { db } from '@/lib/drizzle';
import {
  buildTestOrder,
  buildTestOrderItem,
  createTestProduct,
  createTestUser,
  resetDatabase,
} from '@/test/database/test-data';

import { orderRepository } from './repository';
import { orderItems, orders, type Order } from './schema';
import type { CreateOrderInput } from './types';

vi.mock('server-only', () => ({}));

let customer: User;
let admin: User;

const getStock = async (productId: string) => {
  const [product] = await db
    .select({ stock: products.stock })
    .from(products)
    .where(eq(products.id, productId));
  return product.stock;
};

const getStatus = async (orderId: string) => {
  const [order] = await db
    .select({ status: orders.status })
    .from(orders)
    .where(eq(orders.id, orderId));
  return order.status;
};

const createOrder = async (
  overrides: Pick<CreateOrderInput, 'items'> & Partial<CreateOrderInput>,
): Promise<Order> => {
  const order = await orderRepository.create(
    buildTestOrder({ userId: customer.id, ...overrides }),
  );
  if (!order) throw new Error('The test order was not created');
  return order;
};

const createPaidOrder = async (productId: string, quantity: number) => {
  const order = await createOrder({
    items: [buildTestOrderItem({ productId, quantity })],
  });
  await orderRepository.executePaymentTransaction(order.id);
  const [item] = await db
    .select()
    .from(orderItems)
    .where(eq(orderItems.orderId, order.id));
  return { order, item };
};

const requestReturn = async (
  orderId: string,
  orderItemId: string,
  quantity: number,
) => {
  const requestResult = await orderRepository.createReturnRequest({
    orderId,
    requesterId: customer.id,
    type: 'RETURN',
    reason: 'It arrived damaged',
    items: [{ orderItemId, quantity }],
  });
  if (requestResult.outcome !== 'created')
    throw new Error(`The test return was ${requestResult.outcome}`);
  return requestResult.returnRequest;
};

beforeEach(async () => {
  await resetDatabase();
  customer = await createTestUser('USER');
  admin = await createTestUser('ADMIN');
});

describe('creating an order', () => {
  test('a card order leaves the stock untouched until it is paid', async () => {
    const product = await createTestProduct({ stock: 3 });

    const order = await createOrder({
      items: [buildTestOrderItem({ productId: product.id, quantity: 2 })],
    });

    expect(order.status).toBe('PENDING');
    expect(await getStock(product.id)).toBe(3);
  });

  test('an order paid in person reserves its units', async () => {
    const product = await createTestProduct({ stock: 3 });

    await createOrder({
      paymentMethod: 'PHYSICAL',
      items: [buildTestOrderItem({ productId: product.id, quantity: 2 })],
    });

    expect(await getStock(product.id)).toBe(1);
  });

  test('nothing is saved when one product of a reservation has no stock', async () => {
    const available = await createTestProduct({ stock: 5 });
    const soldOut = await createTestProduct({ stock: 0 });

    const order = await orderRepository.create(
      buildTestOrder({
        userId: customer.id,
        paymentMethod: 'PHYSICAL',
        items: [
          buildTestOrderItem({ productId: available.id }),
          buildTestOrderItem({ productId: soldOut.id }),
        ],
      }),
    );

    expect(order).toBeUndefined();
    expect(await getStock(available.id)).toBe(5);
    expect(await db.$count(orders)).toBe(0);
    expect(await db.$count(orderItems)).toBe(0);
  });

  test('reservations that list the same products in opposite order all succeed', async () => {
    const first = await createTestProduct({ stock: 20 });
    const second = await createTestProduct({ stock: 20 });
    const items = [first, second].map(({ id }) =>
      buildTestOrderItem({ productId: id }),
    );

    await Promise.all(
      Array.from({ length: 10 }, (_, index) =>
        createOrder({
          paymentMethod: 'PHYSICAL',
          items: index % 2 === 0 ? items : items.toReversed(),
        }),
      ),
    );

    expect(await getStock(first.id)).toBe(10);
    expect(await getStock(second.id)).toBe(10);
  });
});

describe('paying an order', () => {
  test('two customers paying for the last unit do not oversell it', async () => {
    const product = await createTestProduct({ stock: 1 });
    const items = [buildTestOrderItem({ productId: product.id })];
    const firstOrder = await createOrder({ items });
    const secondOrder = await createOrder({ items });

    const paymentResults = await Promise.all(
      [firstOrder, secondOrder].map(({ id }) =>
        orderRepository.executePaymentTransaction(id),
      ),
    );

    expect(paymentResults.toSorted()).toEqual(['insufficient-stock', 'paid']);
    expect(await getStock(product.id)).toBe(0);
    const statuses = await Promise.all(
      [firstOrder, secondOrder].map(({ id }) => getStatus(id)),
    );
    expect(statuses.toSorted()).toEqual(['PAID', 'PENDING']);
  });

  test('confirming the same payment twice at once takes the stock once', async () => {
    const product = await createTestProduct({ stock: 5 });
    const order = await createOrder({
      items: [buildTestOrderItem({ productId: product.id, quantity: 2 })],
    });

    const paymentResults = await Promise.all([
      orderRepository.executePaymentTransaction(order.id),
      orderRepository.executePaymentTransaction(order.id),
    ]);

    expect(paymentResults.toSorted()).toEqual(['already-processed', 'paid']);
    expect(await getStock(product.id)).toBe(3);
  });

  test('a blend takes one unit of each of its essences', async () => {
    const essences = await Promise.all([
      createTestProduct({ stock: 4 }),
      createTestProduct({ stock: 4 }),
    ]);
    const order = await createOrder({
      items: [
        buildTestOrderItem({
          customBlendEssenceIds: essences.map(({ id }) => id),
          base: 'water',
          quantity: 3,
        }),
      ],
    });

    await orderRepository.executePaymentTransaction(order.id);

    expect(await Promise.all(essences.map(({ id }) => getStock(id)))).toEqual([
      1, 1,
    ]);
  });
});

describe('cancelling a reservation', () => {
  test('cancelling twice at once returns the units once', async () => {
    const product = await createTestProduct({ stock: 5 });
    const order = await createOrder({
      paymentMethod: 'PHYSICAL',
      items: [buildTestOrderItem({ productId: product.id, quantity: 2 })],
    });

    const cancellations = await Promise.all([
      orderRepository.cancelReservation(order.id),
      orderRepository.cancelReservation(order.id),
    ]);

    expect(cancellations.filter(Boolean)).toHaveLength(1);
    expect(await getStock(product.id)).toBe(5);
    expect(await getStatus(order.id)).toBe('CANCELLED');
  });
});

describe('returns', () => {
  test('only one of two requests sent at once stays open', async () => {
    const product = await createTestProduct();
    const { order, item } = await createPaidOrder(product.id, 2);
    const request = {
      orderId: order.id,
      requesterId: customer.id,
      type: 'RETURN' as const,
      reason: 'It arrived damaged',
      items: [{ orderItemId: item.id, quantity: 1 }],
    };

    const requestResults = await Promise.all([
      orderRepository.createReturnRequest(request),
      orderRepository.createReturnRequest(request),
    ]);

    expect(requestResults.map(({ outcome }) => outcome).toSorted()).toEqual([
      'already-requested',
      'created',
    ]);
  });

  test('approving the same return twice at once restocks it once', async () => {
    const product = await createTestProduct({ stock: 5 });
    const { order, item } = await createPaidOrder(product.id, 2);
    const { id } = await requestReturn(order.id, item.id, 1);

    const approvals = await Promise.all(
      [admin, admin].map((reviewer) =>
        orderRepository.resolveReturnRequest({
          id,
          reviewerId: reviewer.id,
          status: 'APPROVED',
        }),
      ),
    );

    expect(approvals.filter(Boolean)).toHaveLength(1);
    expect(await getStock(product.id)).toBe(4);
    expect(await getStatus(order.id)).toBe('PAID');
  });

  test('an order is returned only when its last unit comes back', async () => {
    const product = await createTestProduct({ stock: 5 });
    const { order, item } = await createPaidOrder(product.id, 3);

    const firstRequest = await requestReturn(order.id, item.id, 1);
    await orderRepository.resolveReturnRequest({
      id: firstRequest.id,
      reviewerId: admin.id,
      status: 'APPROVED',
    });
    expect(await getStock(product.id)).toBe(3);
    expect(await getStatus(order.id)).toBe('PAID');

    const secondRequest = await requestReturn(order.id, item.id, 2);
    await orderRepository.resolveReturnRequest({
      id: secondRequest.id,
      reviewerId: admin.id,
      status: 'APPROVED',
    });
    expect(await getStock(product.id)).toBe(5);
    expect(await getStatus(order.id)).toBe('RETURNED');
  });

  test('units that already came back cannot be requested again', async () => {
    const product = await createTestProduct({ stock: 5 });
    const { order, item } = await createPaidOrder(product.id, 2);
    const { id } = await requestReturn(order.id, item.id, 1);
    await orderRepository.resolveReturnRequest({
      id,
      reviewerId: admin.id,
      status: 'APPROVED',
    });

    const requestResult = await orderRepository.createReturnRequest({
      orderId: order.id,
      requesterId: customer.id,
      type: 'RETURN',
      reason: 'It arrived damaged',
      items: [{ orderItemId: item.id, quantity: 2 }],
    });

    expect(requestResult.outcome).toBe('quantity-exceeded');
  });
});
