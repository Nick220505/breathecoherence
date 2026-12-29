import { TransactionRollbackError, type SQL } from 'drizzle-orm';
import { PgDialect } from 'drizzle-orm/pg-core';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { InsufficientStockError } from '@/features/products/errors';
import { products } from '@/features/products/schema';
import {
  ReturnQuantityExceededError,
  ReturnRequestAlreadyExistsError,
  ReturnRequestNotAllowedError,
} from '@/features/returns/errors';
import {
  returnRequestItems,
  returnRequests,
  type ReturnRequestType,
} from '@/features/returns/schema';
import { returnService } from '@/features/returns/service';
import { db } from '@/lib/drizzle';

import { OrderStatusTransitionError } from './errors';
import {
  orderItems,
  orders,
  type OrderStatus,
  type PaymentMethod,
} from './schema';
import { orderService } from './service';
import type { CreateOrderInput, OrderWithItemsAndProducts } from './types';

interface TableUpdate {
  table: object;
  values: Record<string, unknown>;
  condition: SQL;
}

const {
  insertValues,
  updateTable,
  updateReturning,
  updates,
  selectedRows,
  returnedUnits,
} = vi.hoisted(() => ({
  insertValues: vi.fn(),
  updateTable: vi.fn(),
  updateReturning: vi.fn(),
  updates: new Array<TableUpdate>(),
  selectedRows: new Map<object, object[]>(),
  returnedUnits: new Array<{ orderItemId: string; units: number }>(),
}));

vi.mock('server-only', () => ({}));
vi.mock('@/features/activity/service', () => ({
  activityService: { record: vi.fn() },
}));
vi.mock('@/lib/email');
vi.mock('@/features/appointments/service', () => ({ appointmentService: {} }));
vi.mock('@/features/products/service', () => ({ productService: {} }));
vi.mock('@/features/request-limits/service', () => ({
  requestLimitService: { enforce: vi.fn() },
}));
vi.mock('@/features/taxes/service', () => ({
  taxService: {
    calculate: () =>
      Promise.resolve({
        stateTaxCents: 0,
        countyTaxCents: 0,
        taxCounty: null,
        itemTaxCents: [],
      }),
  },
}));
vi.mock('@/features/refunds/service', () => ({ refundService: {} }));
vi.mock('@/components/email-templates/order-confirmation-email', () => ({
  OrderConfirmationEmail: vi.fn(() => null),
}));
vi.mock('@/lib/drizzle', () => ({
  db: { $count: vi.fn(), transaction: vi.fn(), update: updateTable },
}));

const orderDetails = {
  userId: 'user-1',
  totalCents: 2119,
  customerName: 'Customer',
  customerEmail: 'customer@example.com',
  shippingAddress: '1 Main Street',
  shippingCity: 'Miami',
  shippingState: 'FL',
  shippingZipCode: '33101',
  notes: 'Ring twice',
  stateTaxCents: 120,
  countyTaxCents: 20,
  taxCounty: 'Miami-Dade',
};

const buildOrderInput = (paymentMethod: PaymentMethod): CreateOrderInput => ({
  ...orderDetails,
  paymentMethod,
  items: [
    {
      productId: 'product-1',
      productName: 'Olive Essence',
      productDescription: null,
      productImageBase64: null,
      customBlendEssenceIds: null,
      base: null,
      quantity: 1,
      priceCents: 1999,
      taxCents: 140,
    },
  ],
});

const buildOrder = (
  paymentMethod: PaymentMethod | null,
  status: OrderStatus = 'PENDING',
): OrderWithItemsAndProducts => ({
  ...orderDetails,
  id: 'order-1',
  status,
  paymentMethod,
  reservedUntil: null,
  paypalOrderId: null,
  paidWithoutStockAt: null,
  confirmationEmailSentAt: null,
  createdAt: new Date('2026-12-01T00:00:00Z'),
  updatedAt: new Date('2026-12-01T00:00:00Z'),
  items: [],
});

const dialect = new PgDialect();

const getStockChanges = () =>
  updates
    .filter(({ table }) => table === products)
    .map(({ values, condition }) => {
      const stock = dialect.sqlToQuery(values.stock as never);
      return {
        productId: dialect.sqlToQuery(condition).params[0],
        operation: stock.sql,
        quantity: stock.params[0],
      };
    });

const getOrderUpdate = () => {
  const orderUpdates = updates.filter(({ table }) => table === orders);
  expect(orderUpdates).toHaveLength(1);
  const [{ values, condition }] = orderUpdates;
  return { values, condition: dialect.sqlToQuery(condition) };
};

const taken = (productId: string, quantity: number) => ({
  productId,
  operation: '"products"."stock" - $1',
  quantity,
});

const returned = (productId: string, quantity: number) => ({
  productId,
  operation: '"products"."stock" + $1',
  quantity,
});

beforeEach(() => {
  vi.restoreAllMocks();
  vi.clearAllMocks();
  updates.length = 0;
  returnedUnits.length = 0;
  selectedRows.clear();
  selectedRows.set(orderItems, [
    {
      id: 'item-1',
      productId: 'product-1',
      customBlendEssenceIds: null,
      priceCents: 0,
      quantity: 1,
    },
    {
      id: 'item-2',
      productId: null,
      customBlendEssenceIds: ['product-1', 'product-2'],
      priceCents: 0,
      quantity: 2,
    },
  ]);
  insertValues.mockReturnValue({
    returning: vi.fn().mockResolvedValue([{ id: 'order-1' }]),
  });
  updateReturning.mockResolvedValue([{ id: 'product-1' }]);
  updateTable.mockImplementation((table: object) => ({
    set: (values: TableUpdate['values']) => ({
      where: (condition: SQL) => {
        updates.push({ table, values, condition });
        return { returning: updateReturning };
      },
    }),
  }));
  vi.mocked(db.transaction).mockImplementation((callback) =>
    callback({
      $count: () => Promise.resolve(0),
      insert: () => ({ values: insertValues }),
      update: updateTable,
      select: () => ({
        from: (table: object) => ({
          where: () => {
            const rows = Promise.resolve(selectedRows.get(table) ?? []);
            return Object.assign(rows, { for: () => rows });
          },
          innerJoin: () => ({
            where: () => ({ groupBy: () => Promise.resolve(returnedUnits) }),
          }),
        }),
      }),
      rollback: () => {
        throw new TransactionRollbackError();
      },
    } as never),
  );
});

describe('orderService.create stock handling', () => {
  test.each<PaymentMethod>(['CARD', 'PAYPAL'])(
    'saves a pending %s order without taking its items out of stock',
    async (paymentMethod) => {
      await orderService.create(buildOrderInput(paymentMethod));

      expect(insertValues).toHaveBeenCalledWith({
        ...orderDetails,
        paymentMethod,
        reservedUntil: null,
        status: 'PENDING',
      });
      expect(updateTable).not.toHaveBeenCalled();
    },
  );

  test('reserves the items of an order paid at a physical location', async () => {
    const orderInput = buildOrderInput('PHYSICAL');
    const [item] = orderInput.items;

    await orderService.create({
      ...orderInput,
      items: [
        { ...item, quantity: 3 },
        {
          ...item,
          productId: null,
          customBlendEssenceIds: ['product-1', 'product-2'],
          quantity: 2,
        },
      ],
    });

    expect(insertValues).toHaveBeenCalledWith({
      ...orderDetails,
      paymentMethod: 'PHYSICAL',
      reservedUntil: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
      status: 'PENDING',
    });
    expect(getStockChanges()).toEqual([
      taken('product-1', 5),
      taken('product-2', 2),
    ]);
  });

  test('only takes stock that is still available', async () => {
    await orderService.create(buildOrderInput('PHYSICAL'));

    const [{ condition }] = updates;
    expect(dialect.sqlToQuery(condition)).toMatchObject({
      sql: '("products"."id" = $1 and "products"."stock" >= $2)',
      params: ['product-1', 1],
    });
  });

  test('reports insufficient stock when another customer takes the last item', async () => {
    updateReturning.mockResolvedValue([]);

    await expect(
      orderService.create(buildOrderInput('PHYSICAL')),
    ).rejects.toThrow(InsufficientStockError);
  });

  test('does not hide other database errors', async () => {
    vi.mocked(db.transaction).mockRejectedValue(new Error('Connection lost'));

    await expect(
      orderService.create(buildOrderInput('PHYSICAL')),
    ).rejects.toThrow('Connection lost');
  });
});

describe('orderService.processPayment stock handling', () => {
  test.each<PaymentMethod | null>(['CARD', 'PAYPAL', null])(
    'takes the items of a %s order out of stock once per product',
    async (paymentMethod) => {
      vi.spyOn(orderService, 'getById').mockResolvedValue(
        buildOrder(paymentMethod),
      );
      updateReturning.mockResolvedValue([{ id: 'order-1', paymentMethod }]);

      await orderService.processPayment('order-1');

      expect(getOrderUpdate()).toMatchObject({
        values: { status: 'PAID' },
        condition: {
          sql: '("orders"."id" = $1 and "orders"."status" = $2)',
          params: ['order-1', 'PENDING'],
        },
      });
      expect(getStockChanges()).toEqual([
        taken('product-1', 3),
        taken('product-2', 2),
      ]);
    },
  );

  test('does not take the reserved items of a physical order again', async () => {
    vi.spyOn(orderService, 'getById').mockResolvedValue(buildOrder('PHYSICAL'));
    updateReturning.mockResolvedValue([
      { id: 'order-1', paymentMethod: 'PHYSICAL' },
    ]);

    await orderService.processPayment('order-1');

    expect(getOrderUpdate().values).toEqual({ status: 'PAID' });
    expect(getStockChanges()).toEqual([]);
  });
});

describe('orderService.updateStatus conditions', () => {
  test('puts the items of a cancelled reservation back in stock', async () => {
    vi.spyOn(orderService, 'getById').mockResolvedValue(buildOrder('PHYSICAL'));
    updateReturning.mockResolvedValue([{ id: 'order-1' }]);

    await orderService.updateStatus(
      'order-1',
      { status: 'CANCELLED' },
      'staff-1',
    );

    expect(getOrderUpdate()).toMatchObject({
      values: { status: 'CANCELLED' },
      condition: {
        sql: '("orders"."id" = $1 and "orders"."status" = $2 and "orders"."payment_method" = $3)',
        params: ['order-1', 'PENDING', 'PHYSICAL'],
      },
    });
    expect(getStockChanges()).toEqual([
      returned('product-1', 3),
      returned('product-2', 2),
    ]);
  });

  test('leaves the stock alone when the reservation was already resolved', async () => {
    vi.spyOn(orderService, 'getById').mockResolvedValue(buildOrder('PHYSICAL'));
    updateReturning.mockResolvedValue([]);

    await expect(
      orderService.updateStatus('order-1', { status: 'CANCELLED' }, 'staff-1'),
    ).rejects.toThrow(OrderStatusTransitionError);
    expect(getStockChanges()).toEqual([]);
  });

  test('ships only an order that is still paid', async () => {
    vi.spyOn(orderService, 'getById').mockResolvedValue(
      buildOrder('CARD', 'PAID'),
    );

    await orderService.updateStatus(
      'order-1',
      { status: 'SHIPPED' },
      'staff-1',
    );

    expect(getOrderUpdate()).toMatchObject({
      values: { status: 'SHIPPED' },
      condition: {
        sql: '("orders"."id" = $1 and "orders"."status" = $2)',
        params: ['order-1', 'PAID'],
      },
    });
    expect(getStockChanges()).toEqual([]);
  });
});

describe('orderService.updateCardDelivery conditions', () => {
  test('changes only the own card order that is waiting for its payment', async () => {
    vi.spyOn(orderService, 'getById').mockResolvedValue({
      ...buildOrder('CARD'),
      totalCents: 0,
    });

    await orderService.updateCardDelivery('order-1', 'user-1', {
      name: 'Customer',
      email: 'customer@example.com',
      address: '2 Second Street',
      city: 'Austin',
      state: 'TX',
      postalCode: '78701',
    });

    expect(getOrderUpdate()).toMatchObject({
      values: {
        shippingAddress: '2 Second Street',
        notes: null,
        taxCounty: null,
      },
      condition: {
        sql: '("orders"."id" = $1 and "orders"."user_id" = $2 and "orders"."status" = $3 and "orders"."payment_method" = $4)',
        params: ['order-1', 'user-1', 'PENDING', 'CARD'],
      },
    });
  });
});

describe('returnService.resolve stock handling', () => {
  const requestType = (type: ReturnRequestType) =>
    selectedRows.set(returnRequests, [
      {
        id: 'return-1',
        latestForOrderId: 'order-1',
        type,
        status: 'REQUESTED',
      },
    ]);
  const approve = () =>
    returnService.resolve('return-1', 'admin-1', {
      status: 'APPROVED',
    });

  beforeEach(() => {
    requestType('RETURN');
    selectedRows.set(orders, [{ id: 'order-1', status: 'SHIPPED' }]);
    updateReturning.mockResolvedValue([{ id: 'return-1' }]);
  });

  test('puts the whole order back in stock for a request without products', async () => {
    await approve();

    expect(getOrderUpdate().values).toEqual({ status: 'RETURNED' });
    expect(getStockChanges()).toEqual([
      returned('product-1', 3),
      returned('product-2', 2),
    ]);
  });

  test('puts only the chosen units back in stock and keeps the status of the order', async () => {
    selectedRows.set(returnRequestItems, [
      { orderItemId: 'item-2', quantity: 1 },
    ]);

    await approve();

    expect(getStockChanges()).toEqual([
      returned('product-1', 1),
      returned('product-2', 1),
    ]);
    expect(updates.some(({ table }) => table === orders)).toBe(false);
  });

  test('marks the order as returned with its last units', async () => {
    returnedUnits.push(
      { orderItemId: 'item-1', units: 1 },
      { orderItemId: 'item-2', units: 1 },
    );
    selectedRows.set(returnRequestItems, [
      { orderItemId: 'item-2', quantity: 1 },
    ]);

    await approve();

    expect(getStockChanges()).toEqual([
      returned('product-1', 1),
      returned('product-2', 1),
    ]);
    expect(getOrderUpdate().values).toEqual({ status: 'RETURNED' });
  });

  test('never returns more units than were bought', async () => {
    returnedUnits.push({ orderItemId: 'item-2', units: 2 });
    selectedRows.set(returnRequestItems, [
      { orderItemId: 'item-2', quantity: 2 },
    ]);

    await approve();

    expect(getStockChanges()).toEqual([]);
  });

  test('changes neither the stock nor the order for an approved exchange', async () => {
    requestType('EXCHANGE');
    selectedRows.set(returnRequestItems, [
      { orderItemId: 'item-1', quantity: 1 },
    ]);

    await approve();

    expect(getStockChanges()).toEqual([]);
    expect(updates.map(({ table }) => table)).toEqual([returnRequests]);
  });

  test('leaves the stock alone when the return is rejected', async () => {
    await returnService.resolve('return-1', 'admin-1', {
      status: 'REJECTED',
    });

    expect(getStockChanges()).toEqual([]);
  });
});

describe('returnService.create conditions', () => {
  const request = (quantity: number) =>
    returnService.create({
      orderId: 'order-1',
      requesterId: 'user-1',
      type: 'RETURN',
      reason: 'The item arrived damaged',
      items: [{ orderItemId: 'item-2', quantity }],
    });

  beforeEach(() => {
    vi.spyOn(orderService, 'getById').mockResolvedValue(
      buildOrder('CARD', 'PAID'),
    );
    selectedRows.set(orders, [{ id: 'order-1', status: 'PAID' }]);
    insertValues.mockReturnValue({
      returning: vi.fn().mockResolvedValue([{ id: 'return-2' }]),
    });
  });

  test('stores the chosen units and replaces the previous resolved request', async () => {
    returnedUnits.push({ orderItemId: 'item-2', units: 1 });

    await expect(request(1)).resolves.toEqual({ id: 'return-2' });

    expect(updates).toMatchObject([
      {
        table: returnRequests,
        values: { latestForOrderId: null, supersededForOrderId: 'order-1' },
      },
    ]);
    expect(insertValues).toHaveBeenCalledWith([
      { orderItemId: 'item-2', quantity: 1, returnRequestId: 'return-2' },
    ]);
  });

  test('refuses units that were already returned', async () => {
    returnedUnits.push({ orderItemId: 'item-2', units: 1 });

    await expect(request(2)).rejects.toThrow(ReturnQuantityExceededError);
    expect(insertValues).not.toHaveBeenCalled();
  });

  test('refuses a product of another order', async () => {
    selectedRows.set(orderItems, []);

    await expect(request(1)).rejects.toThrow(ReturnQuantityExceededError);
  });

  test('refuses a second request while the first one waits for review', async () => {
    selectedRows.set(returnRequests, [{ id: 'return-1' }]);

    await expect(request(1)).rejects.toThrow(ReturnRequestAlreadyExistsError);
    expect(insertValues).not.toHaveBeenCalled();
  });

  test('refuses an order that is not paid', async () => {
    selectedRows.set(orders, [{ id: 'order-1', status: 'PENDING' }]);

    await expect(request(1)).rejects.toThrow(ReturnRequestNotAllowedError);
  });
});
