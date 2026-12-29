import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import type { User } from '@/features/auth/schema';
import { orderRepository } from '@/features/orders/repository';
import { orderItems, orders, type Order } from '@/features/orders/schema';
import type { OrderInsertInput } from '@/features/orders/types';
import { paymentRepository } from '@/features/payments/repository';
import { products } from '@/features/products/schema';
import { refunds } from '@/features/refunds/schema';
import { db } from '@/lib/drizzle';
import {
  buildTestOrder,
  buildTestOrderItem,
  createTestProduct,
  createTestUser,
  requireOrder,
  resetDatabase,
} from '@/test/database/test-data';

import { returnRepository } from './repository';
import { returnRequestItems, type ReturnRequestType } from './schema';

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
  overrides: Pick<OrderInsertInput, 'items'> & Partial<OrderInsertInput>,
): Promise<Order> =>
  requireOrder(
    await orderRepository.create(
      buildTestOrder({ userId: customer.id, ...overrides }),
    ),
  );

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

const createRefundableOrder = async (quantity: number, totalCents: number) => {
  const product = await createTestProduct({ stock: 10 });
  const order = await createOrder({
    totalCents,
    items: [
      buildTestOrderItem({
        productId: product.id,
        quantity,
        priceCents: 1_999,
      }),
    ],
  });
  await paymentRepository.create({
    orderId: order.id,
    provider: 'STRIPE',
    providerPaymentId: `pi_${order.id}`,
    amountCents: totalCents,
  });
  const [item] = await db
    .select()
    .from(orderItems)
    .where(eq(orderItems.orderId, order.id));
  return { order, item };
};

const getRefunds = (orderId: string) =>
  db.select().from(refunds).where(eq(refunds.orderId, orderId));

const requestReturn = async (
  orderId: string,
  orderItemId: string,
  quantity: number,
  type: ReturnRequestType = 'RETURN',
) => {
  const requestResult = await returnRepository.create({
    orderId,
    requesterId: customer.id,
    type,
    reason: 'It arrived damaged',
    items: [{ orderItemId, quantity }],
  });
  if (requestResult.outcome !== 'created')
    throw new Error(`The test return was ${requestResult.outcome}`);
  return requestResult.returnRequest;
};

const approveRequest = (id: string) =>
  returnRepository.resolve({
    id,
    reviewerId: admin.id,
    status: 'APPROVED',
  });

beforeEach(async () => {
  await resetDatabase();
  customer = await createTestUser('USER');
  admin = await createTestUser('ADMIN');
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
      returnRepository.create(request),
      returnRepository.create(request),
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
        returnRepository.resolve({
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
    await returnRepository.resolve({
      id: firstRequest.id,
      reviewerId: admin.id,
      status: 'APPROVED',
    });
    expect(await getStock(product.id)).toBe(3);
    expect(await getStatus(order.id)).toBe('PAID');

    const secondRequest = await requestReturn(order.id, item.id, 2);
    await returnRepository.resolve({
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
    await returnRepository.resolve({
      id,
      reviewerId: admin.id,
      status: 'APPROVED',
    });

    const requestResult = await returnRepository.create({
      orderId: order.id,
      requesterId: customer.id,
      type: 'RETURN',
      reason: 'It arrived damaged',
      items: [{ orderItemId: item.id, quantity: 2 }],
    });

    expect(requestResult.outcome).toBe('quantity-exceeded');
  });
});

describe('refunds', () => {
  test('approving the same return twice at once refunds it once', async () => {
    const { order, item } = await createRefundableOrder(1, 2_119);
    await orderRepository.executePaymentTransaction(order.id);
    const { id } = await requestReturn(order.id, item.id, 1);

    const approvals = await Promise.all([
      approveRequest(id),
      approveRequest(id),
    ]);

    const [refund, ...otherRefunds] = await getRefunds(order.id);
    expect(otherRefunds).toEqual([]);
    expect(refund).toMatchObject({
      returnRequestId: id,
      amountCents: 2_119,
      status: 'PENDING',
      attempt: 1,
      providerRefundId: null,
    });
    expect(refund.paymentId).not.toBeNull();
    expect(approvals.filter(Boolean)).toMatchObject([{ refundId: refund.id }]);
  });

  test('returning unit by unit refunds exactly what the customer paid', async () => {
    const { order, item } = await createRefundableOrder(3, 6_357);
    await orderRepository.executePaymentTransaction(order.id);

    for (let unit = 0; unit < 3; unit += 1) {
      const { id } = await requestReturn(order.id, item.id, 1);
      const [requestedItem] = await returnRepository.findRequestedRefundItems([
        id,
      ]);
      expect(requestedItem).toEqual({
        returnRequestId: id,
        orderTotalCents: 6_357,
        priceCents: 1_999,
        quantity: 3,
        returnedUnits: unit,
        requestedUnits: 1,
      });
      await approveRequest(id);
    }

    const orderRefunds = await getRefunds(order.id);
    expect(orderRefunds).toHaveLength(3);
    expect(
      orderRefunds.reduce((sum, { amountCents }) => sum + amountCents, 0),
    ).toBe(6_357);
  });

  test('rejecting a return or approving an exchange refunds nothing', async () => {
    const { order, item } = await createRefundableOrder(2, 4_238);
    await orderRepository.executePaymentTransaction(order.id);
    const rejected = await requestReturn(order.id, item.id, 1);
    await returnRepository.resolve({
      id: rejected.id,
      reviewerId: admin.id,
      status: 'REJECTED',
    });
    const exchange = await returnRepository.create({
      orderId: order.id,
      requesterId: customer.id,
      type: 'EXCHANGE',
      reason: 'I want another one',
      items: [{ orderItemId: item.id, quantity: 1 }],
    });
    if (exchange.outcome !== 'created') throw new Error(exchange.outcome);

    await expect(
      approveRequest(exchange.returnRequest.id),
    ).resolves.toMatchObject({
      refundId: null,
    });
    expect(await getRefunds(order.id)).toEqual([]);
  });

  test('an order without a saved payment is refunded by hand', async () => {
    const product = await createTestProduct();
    const { order, item } = await createPaidOrder(product.id, 1);
    const { id } = await requestReturn(order.id, item.id, 1);

    await approveRequest(id);

    expect(await getRefunds(order.id)).toMatchObject([
      { paymentId: null, amountCents: 2_650, status: 'PENDING' },
    ]);
  });
});

test('a request without items of its own is about the whole order', async () => {
  const order = await createOrder({
    items: [
      buildTestOrderItem({ productName: 'First', quantity: 2 }),
      buildTestOrderItem({ productName: 'Second', quantity: 3 }),
    ],
  });
  await orderRepository.executePaymentTransaction(order.id);
  const [firstItem] = await db
    .select()
    .from(orderItems)
    .where(eq(orderItems.productName, 'First'));
  const { id } = await requestReturn(order.id, firstItem.id, 1);
  const readRequest = async () => ({
    items: (await returnRepository.findItems([id]))
      .map(({ productName, quantity }) => ({ productName, quantity }))
      .toSorted((first, second) => first.quantity - second.quantity),
    requestedUnits: (await returnRepository.findRequestedRefundItems([id]))
      .map(({ requestedUnits }) => requestedUnits)
      .toSorted(),
  });

  expect(await readRequest()).toEqual({
    items: [{ productName: 'First', quantity: 1 }],
    requestedUnits: [0, 1],
  });

  await db.delete(returnRequestItems);

  expect(await readRequest()).toEqual({
    items: [
      { productName: 'First', quantity: 2 },
      { productName: 'Second', quantity: 3 },
    ],
    requestedUnits: [2, 3],
  });
});
