import 'server-only';

import {
  and,
  count,
  countDistinct,
  desc,
  eq,
  exists,
  gt,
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
  type SQL,
  sum,
  TransactionRollbackError,
} from 'drizzle-orm';
import { type AnyPgColumn } from 'drizzle-orm/pg-core';

import { users } from '@/features/auth/schema';
import { payments } from '@/features/payments/schema';
import { products } from '@/features/products/schema';
import {
  returnToStock,
  takeFromStock,
} from '@/features/products/stock-queries';
import { createRefund } from '@/features/refunds/refund-queries';
import { refunds } from '@/features/refunds/schema';
import { isApprovedReturn } from '@/features/returns/return-queries';
import {
  returnRequestItems,
  returnRequests,
  type ReturnRequestType,
} from '@/features/returns/schema';
import { addCalendarDays } from '@/lib/calendar';
import { db, type Transaction } from '@/lib/drizzle';

import {
  MAX_ABANDONED_ORDERS_PER_RUN,
  MAX_OPEN_RESERVATIONS,
} from './constants';
import { orderItems, orders, type Order, type OrderStatus } from './schema';
import type {
  AbandonedOrder,
  CancelledPayment,
  DailySales,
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

/**
 * The lines that customers kept, with the tax that was charged. The tax of an
 * order is shared by the price of its lines, and the last line takes the cents
 * that the rounding left.
 */
const selectNetSales = ({ startDate, endDate }: OrderDateRange) => {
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

  const lineCents = sql`${orderItems.priceCents} * ${orderItems.quantity}`;
  const orderSubtotalCents = sql`sum(${lineCents}) over (partition by ${orders.id})`;
  const lines = db
    .select({
      id: orderItems.id,
      orderId: orderItems.orderId,
      orderedAt: orders.createdAt,
      date: orderDateInFlorida.as('date'),
      customerEmail: users.email,
      productId: orderItems.productId,
      productName: orderItems.productName,
      categoryId: products.categoryId,
      customBlendEssenceIds: orderItems.customBlendEssenceIds,
      quantity: orderItems.quantity,
      keptQuantity:
        sql`${orderItems.quantity} - coalesce(${returnedItems.units}, 0)`.as(
          'kept_quantity',
        ),
      cents: sql`${lineCents}`.as('cents'),
      orderSubtotalCents: orderSubtotalCents.as('order_subtotal_cents'),
      orderTaxCents:
        sql`greatest(0, ${orders.totalCents} - ${orderSubtotalCents})`.as(
          'order_tax_cents',
        ),
      isLastLine:
        sql`row_number() over (partition by ${orders.id} order by ${orderItems.id} desc) = 1`.as(
          'is_last_line',
        ),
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
        lt(orders.createdAt, startOfDayInFlorida(addCalendarDays(endDate, 1))),
        inArray(orders.status, ['PAID', 'SHIPPED']),
      ),
    )
    .as('lines');

  const taxShare = sql`coalesce(round(${lines.orderTaxCents}::numeric * ${lines.cents} / nullif(${lines.orderSubtotalCents}, 0)), 0)`;
  const lineTaxCents = sql`case when ${lines.isLastLine} then ${lines.orderTaxCents} - sum(${taxShare}) over (partition by ${lines.orderId}) + ${taxShare} else ${taxShare} end`;
  const keepShare = (cents: SQL | SQL.Aliased) =>
    sql`round((${cents})::numeric * ${lines.keptQuantity} / ${lines.quantity})`.mapWith(
      Number,
    );
  return db
    .select({
      id: lines.id,
      orderId: lines.orderId,
      orderedAt: lines.orderedAt,
      date: lines.date,
      customerEmail: lines.customerEmail,
      productId: lines.productId,
      productName: lines.productName,
      categoryId: lines.categoryId,
      customBlendEssenceIds: lines.customBlendEssenceIds,
      quantity: sql`${lines.keptQuantity}`.mapWith(Number).as('net_quantity'),
      subtotalCents: keepShare(lines.cents).as('net_cents'),
      taxCents: keepShare(lineTaxCents).as('net_tax_cents'),
    })
    .from(lines)
    .as('net_sales');
};

export const orderRepository = {
  async findSalesReportRows(
    dateRange: OrderDateRange,
  ): Promise<SalesReportRow[]> {
    const netSales = selectNetSales(dateRange);
    const salesRows = await db
      .select()
      .from(netSales)
      .where(gt(netSales.quantity, 0))
      .orderBy(desc(netSales.orderedAt), netSales.id);
    return salesRows;
  },

  async findDailySales(dateRange: OrderDateRange): Promise<DailySales[]> {
    const netSales = selectNetSales(dateRange);
    const dailySales = await db
      .select({
        date: netSales.date,
        revenueCents:
          sql`sum(${netSales.subtotalCents} + ${netSales.taxCents})`.mapWith(
            Number,
          ),
        orders: countDistinct(netSales.orderId),
      })
      .from(netSales)
      .where(gt(netSales.quantity, 0))
      .groupBy(netSales.date);
    return dailySales;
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
        paypalOrderId: orders.paypalOrderId,
        createdAt: orders.createdAt,
      })
      .from(orders)
      .where(and(isUnpaidOnlineOrder(), lt(orders.createdAt, createdBefore)))
      .orderBy(orders.createdAt)
      .limit(MAX_ABANDONED_ORDERS_PER_RUN);
  },

  async findPaidPendingIds(): Promise<string[]> {
    const paidOrders = await db
      .select({ id: orders.id })
      .from(orders)
      .where(
        and(
          eq(orders.status, 'PENDING'),
          inArray(orders.paymentMethod, ['CARD', 'PAYPAL']),
          isNull(orders.paidWithoutStockAt),
          exists(
            db
              .select({ id: payments.id })
              .from(payments)
              .where(eq(payments.orderId, orders.id)),
          ),
          notExists(
            db
              .select({ id: refunds.id })
              .from(refunds)
              .where(eq(refunds.orderId, orders.id)),
          ),
        ),
      )
      .orderBy(orders.createdAt);
    return paidOrders.map(({ id }) => id);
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

  async updatePayPalOrderId({
    id,
    paypalOrderId,
  }: Pick<Order, 'id' | 'paypalOrderId'>): Promise<void> {
    await db.update(orders).set({ paypalOrderId }).where(eq(orders.id, id));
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
