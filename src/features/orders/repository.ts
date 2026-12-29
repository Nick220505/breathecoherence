import 'server-only';

import {
  and,
  count,
  desc,
  eq,
  exists,
  gte,
  inArray,
  isNotNull,
  isNull,
  lt,
  lte,
  ne,
  notExists,
  or,
  sql,
  sum,
  TransactionRollbackError,
} from 'drizzle-orm';
import { type AnyPgColumn } from 'drizzle-orm/pg-core';

import { addCalendarDays } from '@/features/appointments/dates';
import { users } from '@/features/auth/schema';
import { payments } from '@/features/payments/schema';
import { products } from '@/features/products/schema';
import {
  returnToStock,
  takeFromStock,
} from '@/features/products/stock-queries';
import { createRefund } from '@/features/refunds/refund-queries';
import { isApprovedReturn } from '@/features/returns/return-queries';
import {
  returnRequestItems,
  returnRequests,
  type ReturnRequestType,
} from '@/features/returns/schema';
import { db, type Transaction } from '@/lib/drizzle';

import {
  MAX_ABANDONED_ORDERS_PER_RUN,
  MAX_OPEN_RESERVATIONS,
} from './constants';
import { orderItems, orders, type Order, type OrderStatus } from './schema';
import type {
  AbandonedOrder,
  CancelledPayment,
  DeliveryDetails,
  OrderCreationPeriod,
  OrderDateRange,
  OrderFilters,
  OrderInsertInput,
  OrderStatusCount,
  OrderWithItemsAndProducts,
  OrderWithUser,
  PaymentTransactionResult,
  SalesReportRow,
  UnfulfilledPayment,
} from './types';
import type { OrderEditableStatus } from './validators';

const isRequestOfListedOrder = or(
  eq(returnRequests.latestForOrderId, orders.id),
  eq(returnRequests.supersededForOrderId, orders.id),
);

const sumUnits = (quantity: AnyPgColumn) =>
  sql`coalesce(${sum(quantity)}, 0)`.mapWith(Number).as('units');

const selectOrderUnits = () =>
  db
    .select({ units: sumUnits(orderItems.quantity) })
    .from(orderItems)
    .where(eq(orderItems.orderId, orders.id));

const selectApprovedUnits = (type: ReturnRequestType) =>
  db
    .select({ units: sumUnits(returnRequestItems.quantity) })
    .from(returnRequestItems)
    .innerJoin(
      returnRequests,
      eq(returnRequestItems.returnRequestId, returnRequests.id),
    )
    .where(
      and(
        isRequestOfListedOrder,
        eq(returnRequests.type, type),
        eq(returnRequests.status, 'APPROVED'),
      ),
    );

const selectOpenReturnRequest = () =>
  db
    .select({ id: returnRequests.id })
    .from(returnRequests)
    .where(and(isRequestOfListedOrder, eq(returnRequests.status, 'REQUESTED')));

const hasTooManyReservations = async (
  tx: Transaction,
  userId: string,
): Promise<boolean> => {
  await tx
    .select({ id: users.id })
    .from(users)
    .where(eq(users.id, userId))
    .for('no key update');
  const openReservations = await tx.$count(
    orders,
    and(
      eq(orders.userId, userId),
      eq(orders.status, 'PENDING'),
      eq(orders.paymentMethod, 'PHYSICAL'),
    ),
  );
  return openReservations >= MAX_OPEN_RESERVATIONS;
};

/** Midnight in Florida, in UTC like the saved dates, so the index can be used. */
const startOfDayInFlorida = (date: string) =>
  sql`${date}::date::timestamp at time zone 'America/New_York' at time zone 'UTC'`;

const orderDateInFlorida = sql<string>`to_char(${orders.createdAt} at time zone 'UTC' at time zone 'America/New_York', 'YYYY-MM-DD')`;

const isUnpaidOnlineOrder = () =>
  and(
    eq(orders.status, 'PENDING'),
    inArray(orders.paymentMethod, ['CARD', 'PAYPAL']),
    isNull(orders.paidWithoutStockAt),
    notExists(
      db
        .select({ id: payments.id })
        .from(payments)
        .where(eq(payments.orderId, orders.id)),
    ),
  );

export const orderRepository = {
  findSalesReportRows({
    startDate,
    endDate,
  }: OrderDateRange): Promise<SalesReportRow[]> {
    const returnedItems = db
      .select({
        orderItemId: returnRequestItems.orderItemId,
        units: sum(returnRequestItems.quantity).as('returned_units'),
      })
      .from(returnRequestItems)
      .innerJoin(
        returnRequests,
        eq(returnRequestItems.returnRequestId, returnRequests.id),
      )
      .where(isApprovedReturn)
      .groupBy(returnRequestItems.orderItemId)
      .as('returned_items');

    return db
      .select({
        id: orderItems.id,
        orderId: orders.id,
        date: orderDateInFlorida,
        orderTotalCents: orders.totalCents,
        customerEmail: users.email,
        productId: orderItems.productId,
        productName: orderItems.productName,
        categoryId: products.categoryId,
        quantity: orderItems.quantity,
        returnedQuantity: sql`coalesce(${returnedItems.units}, 0)`.mapWith(
          Number,
        ),
        subtotalCents:
          sql<number>`${orderItems.priceCents} * ${orderItems.quantity}`.mapWith(
            Number,
          ),
        customBlendEssenceIds: orderItems.customBlendEssenceIds,
      })
      .from(orders)
      .innerJoin(orderItems, eq(orderItems.orderId, orders.id))
      .leftJoin(users, eq(orders.userId, users.id))
      .leftJoin(returnedItems, eq(returnedItems.orderItemId, orderItems.id))
      .leftJoin(
        products,
        eq(
          products.id,
          sql`coalesce(${orderItems.productId}, ${orderItems.customBlendEssenceIds} ->> 0)`,
        ),
      )
      .where(
        and(
          gte(orders.createdAt, startOfDayInFlorida(startDate)),
          lt(
            orders.createdAt,
            startOfDayInFlorida(addCalendarDays(endDate, 1)),
          ),
          inArray(orders.status, ['PAID', 'SHIPPED']),
        ),
      )
      .orderBy(desc(orders.createdAt));
  },

  findMany({
    userId,
    limit,
    offset = 0,
    excludeUnpaid,
  }: OrderFilters = {}): Promise<OrderWithUser[]> {
    const query = db
      .select({
        id: orders.id,
        totalCents: orders.totalCents,
        status: orders.status,
        paymentMethod: orders.paymentMethod,
        paidWithoutStockAt: orders.paidWithoutStockAt,
        createdAt: orders.createdAt,
        user: users.email,
        itemCount: selectOrderUnits().as('item_count'),
        returnedUnits: selectApprovedUnits('RETURN').as('returned_units'),
        exchangedUnits: selectApprovedUnits('EXCHANGE').as('exchanged_units'),
        hasOpenReturnRequest: exists(selectOpenReturnRequest()).mapWith(
          Boolean,
        ),
      })
      .from(orders)
      .leftJoin(users, eq(orders.userId, users.id))
      .where(
        and(
          userId ? eq(orders.userId, userId) : undefined,
          excludeUnpaid
            ? or(
                ne(orders.status, 'PENDING'),
                isNull(orders.paymentMethod),
                eq(orders.paymentMethod, 'PHYSICAL'),
                isNotNull(orders.paidWithoutStockAt),
              )
            : undefined,
        ),
      )
      .orderBy(desc(orders.createdAt), desc(orders.id))
      .offset(offset)
      .$dynamic();

    return limit ? query.limit(limit) : query;
  },

  countByStatus(): Promise<OrderStatusCount[]> {
    return db
      .select({
        status: orders.status,
        count: count(),
      })
      .from(orders)
      .groupBy(orders.status);
  },

  findUnfulfilledPayments(): Promise<UnfulfilledPayment[]> {
    return db
      .select({
        id: orders.id,
        paidWithoutStockAt: orders.paidWithoutStockAt,
        customerName: users.name,
        customerEmail: users.email,
      })
      .from(orders)
      .innerJoin(users, eq(orders.userId, users.id))
      .where(
        and(eq(orders.status, 'PENDING'), isNotNull(orders.paidWithoutStockAt)),
      )
      .orderBy(desc(orders.paidWithoutStockAt));
  },

  async findExpiredReservationIds(currentDate: string): Promise<string[]> {
    const expiredOrders = await db
      .select({ id: orders.id })
      .from(orders)
      .where(
        and(
          eq(orders.status, 'PENDING'),
          eq(orders.paymentMethod, 'PHYSICAL'),
          lt(orders.reservedUntil, currentDate),
        ),
      );
    return expiredOrders.map(({ id }) => id);
  },

  findAbandoned(createdBefore: Date): Promise<AbandonedOrder[]> {
    return db
      .select({
        id: orders.id,
        paymentMethod: orders.paymentMethod,
        createdAt: orders.createdAt,
      })
      .from(orders)
      .where(and(isUnpaidOnlineOrder(), lt(orders.createdAt, createdBefore)))
      .orderBy(orders.createdAt)
      .limit(MAX_ABANDONED_ORDERS_PER_RUN);
  },

  async findMissingConfirmationIds({
    createdAfter,
    createdBefore,
  }: OrderCreationPeriod): Promise<string[]> {
    const unconfirmedOrders = await db
      .select({ id: orders.id })
      .from(orders)
      .where(
        and(
          isNull(orders.confirmationEmailSentAt),
          isNotNull(orders.customerEmail),
          gte(orders.createdAt, createdAfter),
          lte(orders.createdAt, createdBefore),
          or(
            and(
              eq(orders.status, 'PENDING'),
              eq(orders.paymentMethod, 'PHYSICAL'),
            ),
            and(
              eq(orders.status, 'PAID'),
              inArray(orders.paymentMethod, ['CARD', 'PAYPAL']),
            ),
          ),
        ),
      )
      .orderBy(orders.createdAt);
    return unconfirmedOrders.map(({ id }) => id);
  },

  count(): Promise<number> {
    return db.$count(orders);
  },

  async findWithItems({
    id,
    userId,
  }: {
    id: string;
    userId?: string;
  }): Promise<OrderWithItemsAndProducts | undefined> {
    const [order] = await db
      .select()
      .from(orders)
      .where(
        userId
          ? and(eq(orders.id, id), eq(orders.userId, userId))
          : eq(orders.id, id),
      );

    if (!order) return undefined;

    const items = await db
      .select({
        id: orderItems.id,
        orderId: orderItems.orderId,
        productId: orderItems.productId,
        productName: orderItems.productName,
        productDescription: orderItems.productDescription,
        // Old orders keep a large copy of the photo. It is only read when the
        // product has no photo to show anymore.
        productImageBase64: sql<
          string | null
        >`case when ${products.imageUrl} is null then ${orderItems.productImageBase64} end`,
        customBlendEssenceIds: orderItems.customBlendEssenceIds,
        base: orderItems.base,
        quantity: orderItems.quantity,
        priceCents: orderItems.priceCents,
        taxCents: orderItems.taxCents,
        createdAt: orderItems.createdAt,
        updatedAt: orderItems.updatedAt,
        product: {
          id: products.id,
          name: products.name,
          description: products.description,
          priceCents: products.priceCents,
          imageUrl: products.imageUrl,
          categoryId: products.categoryId,
        },
      })
      .from(orderItems)
      .leftJoin(products, eq(orderItems.productId, products.id))
      .where(eq(orderItems.orderId, id))
      .orderBy(orderItems.createdAt, orderItems.id);

    return { ...order, items };
  },

  async create({
    items,
    ...order
  }: OrderInsertInput): Promise<Order | 'too-many-reservations' | undefined> {
    try {
      const createdOrder = await db.transaction(async (tx) => {
        if (
          order.paymentMethod === 'PHYSICAL' &&
          (await hasTooManyReservations(tx, order.userId))
        )
          return 'too-many-reservations';

        const [insertedOrder] = await tx
          .insert(orders)
          .values({ ...order, status: 'PENDING' })
          .returning();

        await tx
          .insert(orderItems)
          .values(
            items.map((item) => ({ ...item, orderId: insertedOrder.id })),
          );

        if (order.paymentMethod === 'PHYSICAL') await takeFromStock(tx, items);

        return insertedOrder;
      });
      return createdOrder;
    } catch (error) {
      if (error instanceof TransactionRollbackError) return undefined;
      throw error;
    }
  },

  async updateStatus({
    id,
    currentStatus,
    status,
  }: {
    id: string;
    currentStatus: OrderStatus;
    status: OrderEditableStatus;
  }): Promise<Order | undefined> {
    const [updated] = await db
      .update(orders)
      .set({ status })
      .where(and(eq(orders.id, id), eq(orders.status, currentStatus)))
      .returning();
    return updated;
  },

  async updateCardDelivery({
    id,
    userId,
    deliveryDetails,
    taxCounty,
  }: {
    id: string;
    userId: string;
    deliveryDetails: DeliveryDetails;
    taxCounty: string | null;
  }): Promise<Order | undefined> {
    const [updated] = await db
      .update(orders)
      .set({ ...deliveryDetails, taxCounty })
      .where(
        and(
          eq(orders.id, id),
          eq(orders.userId, userId),
          eq(orders.status, 'PENDING'),
          eq(orders.paymentMethod, 'CARD'),
        ),
      )
      .returning();
    return updated;
  },

  async recordPaymentWithoutStock(id: string): Promise<void> {
    await db
      .update(orders)
      .set({ paidWithoutStockAt: new Date() })
      .where(
        and(
          eq(orders.id, id),
          eq(orders.status, 'PENDING'),
          isNull(orders.paidWithoutStockAt),
        ),
      );
  },

  async recordConfirmationEmail(id: string): Promise<void> {
    await db
      .update(orders)
      .set({ confirmationEmailSentAt: new Date() })
      .where(eq(orders.id, id));
  },

  cancelReservation(id: string): Promise<Order | undefined> {
    return db.transaction(async (tx) => {
      const [order] = await tx
        .update(orders)
        .set({ status: 'CANCELLED' })
        .where(
          and(
            eq(orders.id, id),
            eq(orders.status, 'PENDING'),
            eq(orders.paymentMethod, 'PHYSICAL'),
          ),
        )
        .returning();

      if (!order) return undefined;

      const items = await tx
        .select()
        .from(orderItems)
        .where(eq(orderItems.orderId, id));
      await returnToStock(tx, items);

      return order;
    });
  },

  cancelUnfulfilledPayment(id: string): Promise<CancelledPayment | undefined> {
    return db.transaction(async (tx) => {
      const [order] = await tx
        .update(orders)
        .set({ status: 'CANCELLED' })
        .where(
          and(
            eq(orders.id, id),
            eq(orders.status, 'PENDING'),
            isNotNull(orders.paidWithoutStockAt),
          ),
        )
        .returning();

      if (!order) return undefined;

      const refundId = await createRefund(tx, {
        orderId: id,
        returnRequestId: null,
        amountCents: order.totalCents,
      });
      return { refundId };
    });
  },

  async cancelAbandoned(id: string): Promise<Order | undefined> {
    const [cancelledOrder] = await db
      .update(orders)
      .set({ status: 'CANCELLED' })
      .where(and(eq(orders.id, id), isUnpaidOnlineOrder()))
      .returning();
    return cancelledOrder;
  },

  async executePaymentTransaction(
    orderId: string,
  ): Promise<PaymentTransactionResult> {
    try {
      const paymentResult = await db.transaction(
        async (tx): Promise<PaymentTransactionResult> => {
          const [order] = await tx
            .update(orders)
            .set({ status: 'PAID' })
            .where(and(eq(orders.id, orderId), eq(orders.status, 'PENDING')))
            .returning();

          if (!order) return 'already-processed';
          if (order.paymentMethod === 'PHYSICAL') return 'paid';

          const items = await tx
            .select()
            .from(orderItems)
            .where(eq(orderItems.orderId, orderId));
          await takeFromStock(tx, items);

          return 'paid';
        },
      );
      return paymentResult;
    } catch (error) {
      if (error instanceof TransactionRollbackError)
        return 'insufficient-stock';
      throw error;
    }
  },
};
