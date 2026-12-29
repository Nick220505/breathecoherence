import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import type { User } from '@/features/auth/schema';
import { paymentRepository } from '@/features/payments/repository';
import { products } from '@/features/products/schema';
import { refunds } from '@/features/refunds/schema';
import { returnRepository } from '@/features/returns/repository';
import { type ReturnRequestType } from '@/features/returns/schema';
import { db } from '@/lib/drizzle';
import {
  buildTestOrder,
  buildTestOrderItem,
  createTestProduct,
  createTestUser,
  requireOrder,
  resetDatabase,
} from '@/test/database/test-data';

import { MAX_OPEN_RESERVATIONS } from './constants';
import { orderRepository } from './repository';
import { orderItems, orders, type Order } from './schema';
import type { OrderInsertInput } from './types';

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

  test('a customer cannot pass the limit of open reservations by ordering at once', async () => {
    const product = await createTestProduct({ stock: 20 });
    const reservation = buildTestOrder({
      userId: customer.id,
      paymentMethod: 'PHYSICAL',
      items: [buildTestOrderItem({ productId: product.id })],
    });

    const results = await Promise.all(
      Array.from({ length: MAX_OPEN_RESERVATIONS + 2 }, () =>
        orderRepository.create(reservation),
      ),
    );

    expect(
      results.filter((result) => result === 'too-many-reservations'),
    ).toHaveLength(2);
    expect(await getStock(product.id)).toBe(20 - MAX_OPEN_RESERVATIONS);
    expect(await db.$count(orders)).toBe(MAX_OPEN_RESERVATIONS);
  });

  test('a cancelled reservation makes room for another one', async () => {
    const reserve = () =>
      createOrder({
        paymentMethod: 'PHYSICAL',
        items: [buildTestOrderItem()],
      });
    const [firstReservation] = await Promise.all(
      Array.from({ length: MAX_OPEN_RESERVATIONS }, reserve),
    );
    await db
      .update(orders)
      .set({ status: 'CANCELLED' })
      .where(eq(orders.id, firstReservation.id));

    expect(await reserve()).toMatchObject({ status: 'PENDING' });
  });

  test('reservations that list the same products in opposite order all succeed', async () => {
    const first = await createTestProduct({ stock: 20 });
    const second = await createTestProduct({ stock: 20 });
    const items = [first, second].map(({ id }) =>
      buildTestOrderItem({ productId: id }),
    );

    const customers = await Promise.all(
      Array.from({ length: 10 }, () => createTestUser('USER')),
    );
    await Promise.all(
      customers.map(({ id }, index) =>
        createOrder({
          userId: id,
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

  test('an order paid while its reservation expires is either paid or cancelled', async () => {
    const product = await createTestProduct({ stock: 5 });
    const order = await createOrder({
      paymentMethod: 'PHYSICAL',
      items: [buildTestOrderItem({ productId: product.id, quantity: 2 })],
    });

    const [paymentResult, cancelledOrder] = await Promise.all([
      orderRepository.executePaymentTransaction(order.id),
      orderRepository.cancelReservation(order.id),
    ]);

    const isPaid = paymentResult === 'paid';
    expect(Boolean(cancelledOrder)).toBe(!isPaid);
    expect(await getStatus(order.id)).toBe(isPaid ? 'PAID' : 'CANCELLED');
    expect(await getStock(product.id)).toBe(isPaid ? 3 : 5);
  });

  test('only unpaid reservations whose last day is over expire', async () => {
    const reserve = (overrides: Partial<OrderInsertInput>) =>
      createOrder({
        paymentMethod: 'PHYSICAL',
        items: [buildTestOrderItem()],
        ...overrides,
      });
    const expired = await reserve({ reservedUntil: '2026-12-30' });
    await reserve({ reservedUntil: '2026-12-31' });
    await reserve({ userId: admin.id, reservedUntil: null });
    const collected = await reserve({ reservedUntil: '2026-12-30' });
    await orderRepository.executePaymentTransaction(collected.id);

    await expect(
      orderRepository.findExpiredReservationIds('2026-12-31'),
    ).resolves.toEqual([expired.id]);
  });
});

describe('abandoned online orders', () => {
  const createdBefore = new Date('2026-12-30T12:00:00Z');
  const createUnpaidOrder = async (
    overrides: Partial<OrderInsertInput> = {},
    createdAt = '2026-12-30T11:00:00Z',
  ) => {
    const order = await createOrder({
      paymentMethod: 'CARD',
      items: [buildTestOrderItem()],
      ...overrides,
    });
    await db
      .update(orders)
      .set({ createdAt: new Date(createdAt) })
      .where(eq(orders.id, order.id));
    return order;
  };
  const recordPayment = (orderId: string) =>
    paymentRepository.create({
      orderId,
      provider: 'STRIPE',
      providerPaymentId: `pi_${orderId}`,
      amountCents: 2_119,
    });

  test('only old card and PayPal orders without a payment are abandoned', async () => {
    const card = await createUnpaidOrder();
    const paypal = await createUnpaidOrder(
      { paymentMethod: 'PAYPAL' },
      '2026-12-30T11:30:00Z',
    );
    await createUnpaidOrder({}, '2026-12-30T13:00:00Z');
    await createUnpaidOrder({ paymentMethod: 'PHYSICAL' });
    const paidWithoutStock = await createUnpaidOrder();
    await orderRepository.recordPaymentWithoutStock(paidWithoutStock.id);
    const charged = await createUnpaidOrder();
    await recordPayment(charged.id);
    const paid = await createUnpaidOrder();
    await orderRepository.executePaymentTransaction(paid.id);

    await expect(
      orderRepository.findAbandoned(createdBefore),
    ).resolves.toMatchObject([
      { id: card.id, paymentMethod: 'CARD' },
      { id: paypal.id, paymentMethod: 'PAYPAL' },
    ]);
    for (const { id } of [paidWithoutStock, charged, paid])
      await expect(
        orderRepository.cancelAbandoned(id),
      ).resolves.toBeUndefined();
  });

  test('an order paid while it is being cancelled ends up either paid or cancelled', async () => {
    const product = await createTestProduct({ stock: 5 });
    const order = await createUnpaidOrder({
      items: [buildTestOrderItem({ productId: product.id, quantity: 2 })],
    });

    const [paymentResult, cancelledOrder] = await Promise.all([
      orderRepository.executePaymentTransaction(order.id),
      orderRepository.cancelAbandoned(order.id),
    ]);

    const isPaid = paymentResult === 'paid';
    expect(Boolean(cancelledOrder)).toBe(!isPaid);
    expect(await getStatus(order.id)).toBe(isPaid ? 'PAID' : 'CANCELLED');
    expect(await getStock(product.id)).toBe(isPaid ? 3 : 5);
  });
});

describe('paid orders that are still pending', () => {
  const createOnlineOrder = () =>
    createOrder({ paymentMethod: 'PAYPAL', items: [buildTestOrderItem()] });
  const recordPayment = (orderId: string) =>
    paymentRepository.create({
      orderId,
      provider: 'PAYPAL',
      providerPaymentId: `capture_${orderId}`,
      amountCents: 2_119,
    });

  test('only the ones with a payment that nobody applied, returned or reviewed', async () => {
    const forgotten = await createOnlineOrder();
    await recordPayment(forgotten.id);
    await createOnlineOrder();
    const paid = await createOnlineOrder();
    await recordPayment(paid.id);
    await orderRepository.executePaymentTransaction(paid.id);
    const withoutStock = await createOnlineOrder();
    await recordPayment(withoutStock.id);
    await orderRepository.recordPaymentWithoutStock(withoutStock.id);
    const refunded = await createOnlineOrder();
    const payment = await recordPayment(refunded.id);
    await db.insert(refunds).values({
      orderId: refunded.id,
      paymentId: payment?.id,
      amountCents: 2_119,
    });

    await expect(orderRepository.findPaidPendingIds()).resolves.toEqual([
      forgotten.id,
    ]);
  });

  test('two checks at once take the units of an order only once', async () => {
    const product = await createTestProduct({ stock: 5 });
    const order = await createOrder({
      paymentMethod: 'PAYPAL',
      items: [buildTestOrderItem({ productId: product.id, quantity: 2 })],
    });
    await recordPayment(order.id);

    const results = await Promise.all([
      orderRepository.executePaymentTransaction(order.id),
      orderRepository.executePaymentTransaction(order.id),
    ]);

    expect(results.toSorted()).toEqual(['already-processed', 'paid']);
    expect(await getStock(product.id)).toBe(3);
  });

  test('an order keeps the id of its PayPal order', async () => {
    const order = await createOnlineOrder();

    await orderRepository.updatePayPalOrderId({
      id: order.id,
      paypalOrderId: 'PAYPAL1',
    });

    await expect(
      orderRepository.findAbandoned(new Date(Date.now() + 60_000)),
    ).resolves.toMatchObject([{ id: order.id, paypalOrderId: 'PAYPAL1' }]);
  });
});

describe('finding missing confirmations', () => {
  const period = {
    createdAfter: new Date('2026-12-24T12:00:00Z'),
    createdBefore: new Date('2026-12-31T12:00:00Z'),
  };

  const createOrderAt = async (
    createdAt: string,
    overrides: Partial<OrderInsertInput> = {},
  ) => {
    const order = await createOrder({
      items: [buildTestOrderItem()],
      ...overrides,
    });
    await db
      .update(orders)
      .set({ createdAt: new Date(createdAt) })
      .where(eq(orders.id, order.id));
    return order.id;
  };

  test('lists the recent orders that should have got one', async () => {
    const reserved = await createOrderAt('2026-12-25T12:00:00Z', {
      paymentMethod: 'PHYSICAL',
    });
    const paid = await createOrderAt('2026-12-26T12:00:00Z');
    await orderRepository.executePaymentTransaction(paid);

    await expect(
      orderRepository.findMissingConfirmationIds(period),
    ).resolves.toEqual([reserved, paid]);
  });

  test('leaves out every order that needs none', async () => {
    const [confirmed, tooOld, tooRecent, withoutEmail] = await Promise.all([
      createOrderAt('2026-12-26T12:00:00Z'),
      createOrderAt('2026-12-23T12:00:00Z'),
      createOrderAt('2026-12-31T12:05:00Z'),
      createOrderAt('2026-12-26T12:00:00Z'),
    ]);
    for (const id of [confirmed, tooOld, tooRecent, withoutEmail])
      await orderRepository.executePaymentTransaction(id);
    await orderRepository.recordConfirmationEmail(confirmed);
    await db
      .update(orders)
      .set({ customerEmail: null })
      .where(eq(orders.id, withoutEmail));
    await createOrderAt('2026-12-26T12:00:00Z');
    const cancelled = await createOrderAt('2026-12-26T12:00:00Z', {
      paymentMethod: 'PHYSICAL',
    });
    await orderRepository.cancelReservation(cancelled);

    await expect(
      orderRepository.findMissingConfirmationIds(period),
    ).resolves.toEqual([]);
  });
});

describe('refunding a payment without stock', () => {
  test('cancelling a payment without stock twice at once refunds it once', async () => {
    const { order } = await createRefundableOrder(1, 2_119);
    await orderRepository.recordPaymentWithoutStock(order.id);

    const cancellations = await Promise.all([
      orderRepository.cancelUnfulfilledPayment(order.id),
      orderRepository.cancelUnfulfilledPayment(order.id),
    ]);

    expect(cancellations.filter(Boolean)).toHaveLength(1);
    expect(await getStatus(order.id)).toBe('CANCELLED');
    expect(await getRefunds(order.id)).toMatchObject([
      { returnRequestId: null, amountCents: 2_119, status: 'PENDING' },
    ]);
  });

  test('an order nobody paid is not refunded', async () => {
    const { order } = await createRefundableOrder(1, 2_119);

    await expect(
      orderRepository.cancelUnfulfilledPayment(order.id),
    ).resolves.toBeUndefined();
    expect(await getStatus(order.id)).toBe('PENDING');
    expect(await getRefunds(order.id)).toEqual([]);
  });
});

describe('net sales', () => {
  const december = { startDate: '2026-12-01', endDate: '2026-12-31' };

  const createSale = async (
    totalCents: number,
    prices: [quantity: number, priceCents: number][],
    createdAt = new Date('2026-12-20T15:00:00Z'),
  ) => {
    const order = await createOrder({
      totalCents,
      items: prices.map(([quantity, priceCents]) =>
        buildTestOrderItem({
          quantity,
          priceCents,
          productName: `${quantity} x ${priceCents}`,
        }),
      ),
    });
    await db
      .update(orders)
      .set({ createdAt, status: 'PAID' })
      .where(eq(orders.id, order.id));
    const items = await db
      .select()
      .from(orderItems)
      .where(eq(orderItems.orderId, order.id));
    return {
      order,
      getItem: (name: string) =>
        items.find(({ productName }) => productName === name)?.id ?? '',
    };
  };

  const getReport = async () => {
    const rows = await orderRepository.findSalesReportRows(december);
    return rows
      .map(({ productName, quantity, subtotalCents, taxCents }) => ({
        productName,
        quantity,
        subtotalCents,
        taxCents,
      }))
      .toSorted((first, second) => second.subtotalCents - first.subtotalCents);
  };

  test('the tax that was charged is shared by the price of each line', async () => {
    await createSale(3_179, [
      [1, 1_999],
      [1, 1_000],
    ]);

    await expect(getReport()).resolves.toEqual([
      {
        productName: '1 x 1999',
        quantity: 1,
        subtotalCents: 1_999,
        taxCents: 120,
      },
      {
        productName: '1 x 1000',
        quantity: 1,
        subtotalCents: 1_000,
        taxCents: 60,
      },
    ]);
  });

  test('no cent of the tax is lost when it cannot be split evenly', async () => {
    await createSale(3_100, [
      [1, 1_000],
      [1, 1_000],
      [1, 1_000],
    ]);

    const report = await getReport();

    expect(report.map(({ taxCents }) => taxCents).toSorted()).toEqual([
      33, 33, 34,
    ]);
    await expect(orderRepository.findDailySales(december)).resolves.toEqual([
      { date: '2026-12-20', revenueCents: 3_100, orders: 1 },
    ]);
  });

  test.each([
    { name: 'charged without tax', totalCents: 1_000, priceCents: 1_000 },
    { name: 'given away', totalCents: 0, priceCents: 0 },
    { name: 'charged below its price', totalCents: 900, priceCents: 1_000 },
  ])('an order $name has no tax', async ({ totalCents, priceCents }) => {
    await createSale(totalCents, [[1, priceCents]]);

    await expect(getReport()).resolves.toMatchObject([
      { subtotalCents: priceCents, taxCents: 0 },
    ]);
  });

  test('returned units leave the income and the tax', async () => {
    const { order, getItem } = await createSale(4_240, [
      [3, 1_000],
      [1, 1_000],
    ]);
    const { order: returnedOrder, getItem: getReturnedItem } = await createSale(
      1_060,
      [[1, 1_000]],
    );
    for (const [orderId, itemId] of [
      [order.id, getItem('3 x 1000')],
      [order.id, getItem('1 x 1000')],
      [returnedOrder.id, getReturnedItem('1 x 1000')],
    ]) {
      const { id } = await requestReturn(orderId, itemId, 1);
      await approveRequest(id);
    }
    await db.update(orders).set({ status: 'PAID' });

    await expect(getReport()).resolves.toEqual([
      {
        productName: '3 x 1000',
        quantity: 2,
        subtotalCents: 2_000,
        taxCents: 120,
      },
    ]);
    await expect(orderRepository.findDailySales(december)).resolves.toEqual([
      { date: '2026-12-20', revenueCents: 2_120, orders: 1 },
    ]);
  });

  test('each day in Florida adds up its own orders', async () => {
    await createSale(1_060, [[1, 1_000]], new Date('2026-12-21T04:59:00Z'));
    await createSale(2_120, [[2, 1_000]], new Date('2026-12-21T05:00:00Z'));
    await createSale(1_060, [[1, 1_000]], new Date('2026-12-21T20:00:00Z'));

    const dailySales = await orderRepository.findDailySales(december);

    expect(
      dailySales.toSorted((first, second) =>
        first.date.localeCompare(second.date),
      ),
    ).toEqual([
      { date: '2026-12-20', revenueCents: 1_060, orders: 1 },
      { date: '2026-12-21', revenueCents: 3_180, orders: 2 },
    ]);
  });
});

describe('reading orders', () => {
  test.each([
    {
      change: 'no clock change',
      startDate: '2026-01-01',
      endDate: '2026-01-31',
      firstMoment: '2026-01-01T05:00:00.000Z',
      lastMoment: '2026-02-01T04:59:59.999Z',
    },
    {
      change: 'the clocks going forward',
      startDate: '2026-03-08',
      endDate: '2026-03-08',
      firstMoment: '2026-03-08T05:00:00.000Z',
      lastMoment: '2026-03-09T03:59:59.999Z',
    },
    {
      change: 'the clocks going back',
      startDate: '2026-11-01',
      endDate: '2026-11-01',
      firstMoment: '2026-11-01T04:00:00.000Z',
      lastMoment: '2026-11-02T04:59:59.999Z',
    },
  ])(
    'the sales report covers whole days in Florida with $change',
    async ({ startDate, endDate, firstMoment, lastMoment }) => {
      const first = new Date(firstMoment);
      const last = new Date(lastMoment);
      const moments = [
        new Date(first.getTime() - 1),
        first,
        last,
        new Date(last.getTime() + 1),
      ];
      const created = [];
      for (const createdAt of moments) {
        const order = await createOrder({ items: [buildTestOrderItem()] });
        await db
          .update(orders)
          .set({ createdAt, status: 'PAID' })
          .where(eq(orders.id, order.id));
        created.push(order.id);
      }

      const rows = await orderRepository.findSalesReportRows({
        startDate,
        endDate,
      });

      const [, firstOrderId, lastOrderId] = created;
      expect(rows.map(({ orderId, date }) => ({ orderId, date }))).toEqual([
        { orderId: lastOrderId, date: endDate },
        { orderId: firstOrderId, date: startDate },
      ]);
    },
  );

  test('each order appears on exactly one page, even when they share a date', async () => {
    const created = [];
    for (let count = 0; count < 5; count += 1)
      created.push(await createOrder({ items: [buildTestOrderItem()] }));
    await db.update(orders).set({ createdAt: new Date('2026-12-01') });

    const pages = [
      await orderRepository.findMany({ limit: 2, offset: 0 }),
      await orderRepository.findMany({ limit: 2, offset: 2 }),
      await orderRepository.findMany({ limit: 2, offset: 4 }),
    ];

    expect(pages.map((page) => page.length)).toEqual([2, 2, 1]);
    expect(
      pages
        .flat()
        .map(({ id }) => id)
        .toSorted(),
    ).toEqual(created.map(({ id }) => id).toSorted());
  });

  test('the photo saved in an order is read only when the product has none', async () => {
    const withPhoto = await createTestProduct({
      imageUrl: 'https://example.com/photo.webp',
    });
    const withoutPhoto = await createTestProduct();
    const photo = { productImageBase64: 'data:image/png;base64,AAAA' };
    const order = await createOrder({
      items: [
        buildTestOrderItem({ ...photo, productId: withPhoto.id }),
        buildTestOrderItem({ ...photo, productId: withoutPhoto.id }),
        buildTestOrderItem({ productImageBase64: '/images/custom-blend.jpg' }),
      ],
    });

    const saved = await orderRepository.findWithItems({ id: order.id });

    const photos = new Map(
      saved?.items.map((item) => [item.productId, item.productImageBase64]),
    );
    expect(photos).toEqual(
      new Map([
        [withPhoto.id, null],
        [withoutPhoto.id, photo.productImageBase64],
        [null, '/images/custom-blend.jpg'],
      ]),
    );
  });
  test('the list of orders counts the units and returns of each one', async () => {
    const product = await createTestProduct();
    const { order, item } = await createPaidOrder(product.id, 5);
    const untouched = await createOrder({ items: [buildTestOrderItem()] });
    const returned = await requestReturn(order.id, item.id, 2);
    await approveRequest(returned.id);
    const exchanged = await requestReturn(order.id, item.id, 1, 'EXCHANGE');
    await approveRequest(exchanged.id);
    await requestReturn(order.id, item.id, 1);

    const listed = await orderRepository.findMany();

    expect(listed.find(({ id }) => id === order.id)).toMatchObject({
      itemCount: 5,
      returnedUnits: 2,
      exchangedUnits: 1,
      hasOpenReturnRequest: true,
    });
    expect(listed.find(({ id }) => id === untouched.id)).toMatchObject({
      itemCount: 1,
      returnedUnits: 0,
      exchangedUnits: 0,
      hasOpenReturnRequest: false,
    });
  });
});
