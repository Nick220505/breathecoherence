import 'server-only';

import {
  and,
  count,
  desc,
  eq,
  gte,
  inArray,
  lte,
  sql,
  sum,
  TransactionRollbackError,
} from 'drizzle-orm';

import { users } from '@/features/auth/schema';
import { products } from '@/features/products/schema';
import { db } from '@/lib/drizzle';

import {
  orderItems,
  orders,
  returnRequests,
  type Order,
  type OrderItem,
  type OrderStatus,
  type ReturnRequest,
} from './schema';
import type {
  CreateOrderInput,
  DailyOrderTotal,
  DeliveryDetails,
  OrderDateRange,
  OrderDelivery,
  OrderFilters,
  OrderStatusCount,
  OrderWithItemsAndProducts,
  OrderWithUser,
  PaymentTransactionResult,
  ReturnRequestWithCustomer,
  SalesReportRow,
} from './types';
import type { OrderEditableStatus } from './validators';

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];
type StockItem = Pick<
  OrderItem,
  'productId' | 'customBlendEssenceIds' | 'quantity'
>;

const orderWithUserColumns = {
  id: orders.id,
  totalCents: orders.totalCents,
  status: orders.status,
  paymentMethod: orders.paymentMethod,
  createdAt: orders.createdAt,
  user: users.email,
  itemCount: db.$count(orderItems, eq(orderItems.orderId, orders.id)),
};

const returnRequestWithCustomerColumns = {
  id: returnRequests.id,
  orderId: returnRequests.orderId,
  requesterId: returnRequests.requesterId,
  reason: returnRequests.reason,
  status: returnRequests.status,
  reviewedById: returnRequests.reviewedById,
  reviewedAt: returnRequests.reviewedAt,
  createdAt: returnRequests.createdAt,
  updatedAt: returnRequests.updatedAt,
  customerName: users.name,
  customerEmail: users.email,
};

const orderDeliveryColumns = {
  id: orders.id,
  paymentMethod: orders.paymentMethod,
  customerName: orders.customerName,
  customerEmail: orders.customerEmail,
  shippingAddress: orders.shippingAddress,
  shippingCity: orders.shippingCity,
  shippingState: orders.shippingState,
  shippingZipCode: orders.shippingZipCode,
  notes: orders.notes,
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

const orderDateInFlorida = sql<string>`to_char(${orders.createdAt} at time zone 'UTC' at time zone 'America/New_York', 'YYYY-MM-DD')`;

export const orderRepository = {
  findSalesReportRows({
    startDate,
    endDate,
  }: OrderDateRange): Promise<SalesReportRow[]> {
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
        subtotalCents:
          sql<number>`${orderItems.priceCents} * ${orderItems.quantity}`.mapWith(
            Number,
          ),
        customBlendEssenceIds: orderItems.customBlendEssenceIds,
      })
      .from(orders)
      .innerJoin(orderItems, eq(orderItems.orderId, orders.id))
      .leftJoin(users, eq(orders.userId, users.id))
      .leftJoin(
        products,
        eq(
          products.id,
          sql`coalesce(${orderItems.productId}, ${orderItems.customBlendEssenceIds} ->> 0)`,
        ),
      )
      .where(
        and(
          gte(orderDateInFlorida, startDate),
          lte(orderDateInFlorida, endDate),
          inArray(orders.status, ['PAID', 'SHIPPED']),
        ),
      )
      .orderBy(desc(orders.createdAt));
  },

  findMany({ userId, limit }: OrderFilters = {}): Promise<OrderWithUser[]> {
    const query = db
      .select(orderWithUserColumns)
      .from(orders)
      .leftJoin(users, eq(orders.userId, users.id))
      .where(userId ? eq(orders.userId, userId) : undefined)
      .orderBy(desc(orders.createdAt))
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

  sumPaidByDay({
    startDate,
    endDate,
  }: OrderDateRange): Promise<DailyOrderTotal[]> {
    return db
      .select({
        date: orderDateInFlorida,
        revenueCents: sum(orders.totalCents).mapWith(Number),
        orders: count(),
      })
      .from(orders)
      .where(
        and(
          gte(orderDateInFlorida, startDate),
          lte(orderDateInFlorida, endDate),
          inArray(orders.status, ['PAID', 'SHIPPED']),
        ),
      )
      .groupBy(orderDateInFlorida)
      .orderBy(orderDateInFlorida);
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
        productImageBase64: orderItems.productImageBase64,
        customBlendEssenceIds: orderItems.customBlendEssenceIds,
        quantity: orderItems.quantity,
        priceCents: orderItems.priceCents,
        createdAt: orderItems.createdAt,
        updatedAt: orderItems.updatedAt,
        product: {
          id: products.id,
          name: products.name,
          description: products.description,
          priceCents: products.priceCents,
          imageBase64: products.imageBase64,
          categoryId: products.categoryId,
        },
      })
      .from(orderItems)
      .leftJoin(products, eq(orderItems.productId, products.id))
      .where(eq(orderItems.orderId, id));

    return { ...order, items };
  },

  async findDelivery(id: string): Promise<OrderDelivery | undefined> {
    const [delivery] = await db
      .select(orderDeliveryColumns)
      .from(orders)
      .where(eq(orders.id, id));
    return delivery;
  },

  async findReturnRequestById(id: string): Promise<ReturnRequest | undefined> {
    const [request] = await db
      .select()
      .from(returnRequests)
      .where(eq(returnRequests.id, id));
    return request;
  },

  async findReturnRequestByOrder({
    orderId,
    requesterId,
  }: {
    orderId: string;
    requesterId?: string;
  }): Promise<ReturnRequest | undefined> {
    const [request] = await db
      .select()
      .from(returnRequests)
      .where(
        requesterId
          ? and(
              eq(returnRequests.orderId, orderId),
              eq(returnRequests.requesterId, requesterId),
            )
          : eq(returnRequests.orderId, orderId),
      );
    return request;
  },

  async create({
    items,
    ...order
  }: CreateOrderInput): Promise<Order | undefined> {
    try {
      const createdOrder = await db.transaction(async (tx) => {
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

  async createReturnRequest(data: {
    orderId: string;
    requesterId: string;
    reason: string;
  }): Promise<ReturnRequest | undefined> {
    const [created] = await db
      .insert(returnRequests)
      .values(data)
      .onConflictDoNothing({ target: returnRequests.orderId })
      .returning();
    return created;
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
  }: {
    id: string;
    userId: string;
    deliveryDetails: DeliveryDetails;
  }): Promise<OrderDelivery | undefined> {
    const [updated] = await db
      .update(orders)
      .set(deliveryDetails)
      .where(
        and(
          eq(orders.id, id),
          eq(orders.userId, userId),
          eq(orders.status, 'PENDING'),
          eq(orders.paymentMethod, 'CARD'),
        ),
      )
      .returning(orderDeliveryColumns);
    return updated;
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

  resolveReturnRequest({
    id,
    reviewerId,
    status,
  }: {
    id: string;
    reviewerId: string;
    status: 'APPROVED' | 'REJECTED';
  }): Promise<ReturnRequest | undefined> {
    return db.transaction(async (tx) => {
      const [request] = await tx
        .select()
        .from(returnRequests)
        .where(eq(returnRequests.id, id))
        .for('update');

      if (!request || request.status !== 'REQUESTED') return undefined;

      if (status === 'APPROVED') {
        const [order] = await tx
          .select()
          .from(orders)
          .where(eq(orders.id, request.orderId))
          .for('update');

        if (!order || !['PAID', 'SHIPPED'].includes(order.status)) {
          return undefined;
        }

        const items = await tx
          .select()
          .from(orderItems)
          .where(eq(orderItems.orderId, request.orderId));
        await returnToStock(tx, items);

        await tx
          .update(orders)
          .set({ status: 'RETURNED' })
          .where(eq(orders.id, request.orderId));
      }

      const [updatedRequest] = await tx
        .update(returnRequests)
        .set({
          status,
          reviewedById: reviewerId,
          reviewedAt: new Date(),
        })
        .where(eq(returnRequests.id, id))
        .returning();

      return updatedRequest;
    });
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
