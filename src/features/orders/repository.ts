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
import { alias, type AnyPgColumn } from 'drizzle-orm/pg-core';

import { addCalendarDays } from '@/features/appointments/dates';
import { users } from '@/features/auth/schema';
import { payments } from '@/features/payments/schema';
import { products } from '@/features/products/schema';
import { refunds, type Refund } from '@/features/refunds/schema';
import { db } from '@/lib/drizzle';

import {
  MAX_ABANDONED_ORDERS_PER_RUN,
  MAX_OPEN_RESERVATIONS,
} from './constants';
import { getRefundCents } from './refund-amount';
import {
  orderItems,
  orders,
  returnRequestItems,
  returnRequests,
  type Order,
  type OrderItem,
  type OrderStatus,
  type ReturnRequestType,
} from './schema';
import type {
  AbandonedOrder,
  CancelledPayment,
  CreateReturnRequestInput,
  CreateReturnRequestResult,
  DailySales,
  DeliveryDetails,
  OrderCreationPeriod,
  OrderDateRange,
  OrderFilters,
  OrderInsertInput,
  OrderReturnRequest,
  OrderStatusCount,
  OrderWithItemsAndProducts,
  OrderWithUser,
  PaymentTransactionResult,
  RequestedRefundItem,
  ReturnRequestItem,
  ReturnRequestWithCustomer,
  ReviewedReturnRequest,
  SalesReportRow,
  UnfulfilledPayment,
} from './types';
import type { OrderEditableStatus } from './validators';

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];
type StockItem = Pick<
  OrderItem,
  'productId' | 'customBlendEssenceIds' | 'quantity'
>;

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

const ownItems = alias(returnRequestItems, 'own_items');

const selectOwnItems = () =>
  db
    .select({ id: ownItems.id })
    .from(ownItems)
    .where(eq(ownItems.returnRequestId, returnRequests.id));

const pastReturnItems = alias(returnRequestItems, 'past_return_items');
const pastReturns = alias(returnRequests, 'past_returns');

const selectPastReturnedUnits = () =>
  db
    .select({ units: sumUnits(pastReturnItems.quantity) })
    .from(pastReturnItems)
    .innerJoin(pastReturns, eq(pastReturnItems.returnRequestId, pastReturns.id))
    .where(
      and(
        eq(pastReturnItems.orderItemId, orderItems.id),
        eq(pastReturns.type, 'RETURN'),
        eq(pastReturns.status, 'APPROVED'),
      ),
    );

const returnRequestOrderId = sql<string>`coalesce(${returnRequests.latestForOrderId}, ${returnRequests.supersededForOrderId})`;

const returnRequestColumns = {
  id: returnRequests.id,
  orderId: returnRequestOrderId,
  requesterId: returnRequests.requesterId,
  type: returnRequests.type,
  reason: returnRequests.reason,
  status: returnRequests.status,
  reviewedById: returnRequests.reviewedById,
  reviewedAt: returnRequests.reviewedAt,
  createdAt: returnRequests.createdAt,
  updatedAt: returnRequests.updatedAt,
};

const returnRequestWithCustomerColumns = {
  ...returnRequestColumns,
  customerName: users.name,
  customerEmail: users.email,
};

const getProductQuantities = (items: StockItem[]): [string, number][] => {
  const quantities = new Map<string, number>();

  for (const { productId, customBlendEssenceIds, quantity } of items) {
    const productIds = productId ? [productId] : (customBlendEssenceIds ?? []);
    for (const id of productIds) {
      quantities.set(id, (quantities.get(id) ?? 0) + quantity);
    }
  }

  return [...quantities].toSorted(([firstId], [secondId]) =>
    firstId.localeCompare(secondId),
  );
};

const takeFromStock = async (
  tx: Transaction,
  items: StockItem[],
): Promise<void> => {
  for (const [productId, quantity] of getProductQuantities(items)) {
    const [updatedProduct] = await tx
      .update(products)
      .set({ stock: sql`${products.stock} - ${quantity}` })
      .where(and(eq(products.id, productId), gte(products.stock, quantity)))
      .returning({ id: products.id });

    if (!updatedProduct) tx.rollback();
  }
};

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

const returnToStock = async (
  tx: Transaction,
  items: StockItem[],
): Promise<void> => {
  for (const [productId, quantity] of getProductQuantities(items)) {
    await tx
      .update(products)
      .set({ stock: sql`${products.stock} + ${quantity}` })
      .where(eq(products.id, productId));
  }
};

const createRefund = async (
  tx: Transaction,
  refund: Pick<Refund, 'orderId' | 'returnRequestId' | 'amountCents'>,
): Promise<string | null> => {
  if (refund.amountCents === 0) return null;

  const [payment] = await tx
    .select({ id: payments.id })
    .from(payments)
    .where(eq(payments.orderId, refund.orderId))
    .orderBy(desc(payments.createdAt))
    .limit(1);
  const [createdRefund] = await tx
    .insert(refunds)
    .values({ ...refund, paymentId: payment?.id ?? null })
    .returning({ id: refunds.id });
  return createdRefund.id;
};

/** Midnight in Florida, in UTC like the saved dates, so the index can be used. */
const startOfDayInFlorida = (date: string) =>
  sql`${date}::date::timestamp at time zone 'America/New_York' at time zone 'UTC'`;

const orderDateInFlorida = sql<string>`to_char(${orders.createdAt} at time zone 'UTC' at time zone 'America/New_York', 'YYYY-MM-DD')`;

const isRequestForOrder = (orderId: string) =>
  or(
    eq(returnRequests.latestForOrderId, orderId),
    eq(returnRequests.supersededForOrderId, orderId),
  );

const isApprovedReturn = and(
  eq(returnRequests.type, 'RETURN'),
  eq(returnRequests.status, 'APPROVED'),
);

const selectReturnedUnits = async (
  client: typeof db | Transaction,
  orderId: string,
): Promise<Map<string, number>> => {
  const returnedItems = await client
    .select({
      orderItemId: returnRequestItems.orderItemId,
      units: sum(returnRequestItems.quantity).mapWith(Number),
    })
    .from(returnRequestItems)
    .innerJoin(
      returnRequests,
      eq(returnRequestItems.returnRequestId, returnRequests.id),
    )
    .where(and(isRequestForOrder(orderId), isApprovedReturn))
    .groupBy(returnRequestItems.orderItemId);

  return new Map(
    returnedItems.map(({ orderItemId, units }) => [orderItemId, units]),
  );
};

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

  findReturnRequestsForUser(
    requesterId: string,
  ): Promise<ReturnRequestWithCustomer[]> {
    return db
      .select(returnRequestWithCustomerColumns)
      .from(returnRequests)
      .innerJoin(users, eq(returnRequests.requesterId, users.id))
      .where(eq(returnRequests.requesterId, requesterId))
      .orderBy(desc(returnRequests.createdAt));
  },

  findPendingReturnRequests(): Promise<ReturnRequestWithCustomer[]> {
    return db
      .select(returnRequestWithCustomerColumns)
      .from(returnRequests)
      .innerJoin(users, eq(returnRequests.requesterId, users.id))
      .where(eq(returnRequests.status, 'REQUESTED'))
      .orderBy(desc(returnRequests.createdAt));
  },

  findReturnRequestsByOrder({
    orderId,
    requesterId,
  }: {
    orderId: string;
    requesterId: string;
  }): Promise<OrderReturnRequest[]> {
    return db
      .select(returnRequestColumns)
      .from(returnRequests)
      .where(
        and(
          isRequestForOrder(orderId),
          eq(returnRequests.requesterId, requesterId),
        ),
      )
      .orderBy(desc(returnRequests.createdAt));
  },

  findReturnRequestItems(requestIds: string[]): Promise<ReturnRequestItem[]> {
    return db
      .select({
        returnRequestId: returnRequests.id,
        productId: orderItems.productId,
        productName: orderItems.productName,
        customBlendEssenceIds: orderItems.customBlendEssenceIds,
        base: orderItems.base,
        quantity:
          sql<number>`coalesce(${returnRequestItems.quantity}, ${orderItems.quantity})`.mapWith(
            Number,
          ),
      })
      .from(returnRequests)
      .innerJoin(orderItems, eq(orderItems.orderId, returnRequestOrderId))
      .leftJoin(
        returnRequestItems,
        and(
          eq(returnRequestItems.returnRequestId, returnRequests.id),
          eq(returnRequestItems.orderItemId, orderItems.id),
        ),
      )
      .where(
        and(
          inArray(returnRequests.id, requestIds),
          or(isNotNull(returnRequestItems.id), notExists(selectOwnItems())),
        ),
      )
      .orderBy(orderItems.createdAt, orderItems.id);
  },

  findRequestedRefundItems(
    requestIds: string[],
  ): Promise<RequestedRefundItem[]> {
    return db
      .select({
        returnRequestId: returnRequests.id,
        orderTotalCents: orders.totalCents,
        priceCents: orderItems.priceCents,
        quantity: orderItems.quantity,
        returnedUnits: selectPastReturnedUnits().as('returned_units'),
        requestedUnits:
          sql`case when ${exists(selectOwnItems())} then coalesce(${returnRequestItems.quantity}, 0) else ${orderItems.quantity} end`.mapWith(
            Number,
          ),
      })
      .from(returnRequests)
      .innerJoin(orders, eq(orders.id, returnRequestOrderId))
      .innerJoin(orderItems, eq(orderItems.orderId, orders.id))
      .leftJoin(
        returnRequestItems,
        and(
          eq(returnRequestItems.returnRequestId, returnRequests.id),
          eq(returnRequestItems.orderItemId, orderItems.id),
        ),
      )
      .where(inArray(returnRequests.id, requestIds));
  },

  findReturnedUnits(orderId: string): Promise<Map<string, number>> {
    return selectReturnedUnits(db, orderId);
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

  async findReturnRequestById(
    id: string,
  ): Promise<OrderReturnRequest | undefined> {
    const [request] = await db
      .select(returnRequestColumns)
      .from(returnRequests)
      .where(eq(returnRequests.id, id));
    return request;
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

  createReturnRequest({
    items: requestedItems,
    orderId,
    ...request
  }: CreateReturnRequestInput): Promise<CreateReturnRequestResult> {
    return db.transaction(async (tx): Promise<CreateReturnRequestResult> => {
      const [order] = await tx
        .select()
        .from(orders)
        .where(
          and(eq(orders.id, orderId), eq(orders.userId, request.requesterId)),
        )
        .for('update');

      if (!order || !['PAID', 'SHIPPED'].includes(order.status))
        return { outcome: 'not-allowed' };

      const [openRequest] = await tx
        .select()
        .from(returnRequests)
        .where(
          and(
            eq(returnRequests.latestForOrderId, orderId),
            eq(returnRequests.status, 'REQUESTED'),
          ),
        );
      if (openRequest) return { outcome: 'already-requested' };

      const items = await tx
        .select()
        .from(orderItems)
        .where(eq(orderItems.orderId, orderId));
      const returnedUnits = await selectReturnedUnits(tx, orderId);
      const hasEnoughUnits = requestedItems.every(
        ({ orderItemId, quantity }) => {
          const item = items.find(({ id }) => id === orderItemId);
          return (
            item !== undefined &&
            quantity <= item.quantity - (returnedUnits.get(orderItemId) ?? 0)
          );
        },
      );
      if (!hasEnoughUnits) return { outcome: 'quantity-exceeded' };

      await tx
        .update(returnRequests)
        .set({ latestForOrderId: null, supersededForOrderId: orderId })
        .where(eq(returnRequests.latestForOrderId, orderId));

      const [returnRequest] = await tx
        .insert(returnRequests)
        .values({ ...request, latestForOrderId: orderId })
        .returning(returnRequestColumns);
      await tx.insert(returnRequestItems).values(
        requestedItems.map((item) => ({
          ...item,
          returnRequestId: returnRequest.id,
        })),
      );

      return { outcome: 'created', returnRequest };
    });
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

  resolveReturnRequest({
    id,
    reviewerId,
    status,
  }: {
    id: string;
    reviewerId: string;
    status: 'APPROVED' | 'REJECTED';
  }): Promise<ReviewedReturnRequest | undefined> {
    return db.transaction(async (tx) => {
      const [request] = await tx
        .select()
        .from(returnRequests)
        .where(eq(returnRequests.id, id))
        .for('update');

      if (!request?.latestForOrderId || request.status !== 'REQUESTED')
        return undefined;

      const orderId = request.latestForOrderId;
      let refundId: string | null = null;

      if (status === 'APPROVED') {
        const [order] = await tx
          .select()
          .from(orders)
          .where(eq(orders.id, orderId))
          .for('update');

        if (!order || !['PAID', 'SHIPPED'].includes(order.status)) {
          return undefined;
        }

        if (request.type === 'RETURN') {
          const requestedItems = await tx
            .select()
            .from(returnRequestItems)
            .where(eq(returnRequestItems.returnRequestId, id));
          const items = await tx
            .select()
            .from(orderItems)
            .where(eq(orderItems.orderId, orderId));
          const returnedUnits = await selectReturnedUnits(tx, orderId);

          const itemsToRestock = items.map((item) => {
            const requestedItem = requestedItems.find(
              ({ orderItemId }) => orderItemId === item.id,
            );
            const requestedQuantity =
              requestedItems.length === 0
                ? item.quantity
                : (requestedItem?.quantity ?? 0);
            const remainingQuantity =
              item.quantity - (returnedUnits.get(item.id) ?? 0);
            return {
              ...item,
              remainingQuantity,
              quantity: Math.min(requestedQuantity, remainingQuantity),
            };
          });
          refundId = await createRefund(tx, {
            orderId,
            returnRequestId: id,
            amountCents: getRefundCents(
              order.totalCents,
              items.map((item, index) => ({
                priceCents: item.priceCents,
                quantity: item.quantity,
                returnedUnits: returnedUnits.get(item.id) ?? 0,
                requestedUnits: itemsToRestock[index].quantity,
              })),
            ),
          });
          await returnToStock(
            tx,
            itemsToRestock.filter(({ quantity }) => quantity > 0),
          );

          const isFullyReturned = itemsToRestock.every(
            ({ quantity, remainingQuantity }) => quantity === remainingQuantity,
          );
          if (isFullyReturned) {
            await tx
              .update(orders)
              .set({ status: 'RETURNED' })
              .where(eq(orders.id, orderId));
          }
        }
      }

      const [updatedRequest] = await tx
        .update(returnRequests)
        .set({
          status,
          reviewedById: reviewerId,
          reviewedAt: new Date(),
        })
        .where(eq(returnRequests.id, id))
        .returning(returnRequestColumns);

      return { ...updatedRequest, refundId };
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
