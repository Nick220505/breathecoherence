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
import { categories } from '@/features/categories/schema';
import { products } from '@/features/products/schema';
import { db } from '@/lib/drizzle';

import {
  orderItems,
  orders,
  returnRequests,
  type Order,
  type ReturnRequest,
} from './schema';
import type {
  CreateOrderInput,
  DailyOrderTotal,
  OrderDateRange,
  OrderFilters,
  OrderStatusCount,
  OrderWithItemsAndProducts,
  OrderWithUser,
  PaymentTransactionResult,
  ReturnRequestWithCustomer,
  SalesReportRow,
} from './types';
import type { OrderEditableStatus } from './validators';

const orderWithUserColumns = {
  id: orders.id,
  totalCents: orders.totalCents,
  status: orders.status,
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

export const orderRepository = {
  findSalesReportRows({
    startDate,
    endDate,
  }: OrderDateRange): Promise<SalesReportRow[]> {
    return db
      .select({
        orderId: orders.id,
        createdAt: orders.createdAt,
        customerEmail: users.email,
        productName: orderItems.productName,
        categoryName: categories.name,
        quantity: orderItems.quantity,
        priceCents: orderItems.priceCents,
        subtotalCents:
          sql<number>`${orderItems.priceCents} * ${orderItems.quantity}`.mapWith(
            Number,
          ),
        customBlendEssenceIds: orderItems.customBlendEssenceIds,
      })
      .from(orders)
      .innerJoin(orderItems, eq(orderItems.orderId, orders.id))
      .leftJoin(users, eq(orders.userId, users.id))
      .leftJoin(products, eq(orderItems.productId, products.id))
      .leftJoin(categories, eq(products.categoryId, categories.id))
      .where(
        and(
          gte(orders.createdAt, startDate),
          lte(orders.createdAt, endDate),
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
    const orderDate = sql<string>`to_char(${orders.createdAt}, 'YYYY-MM-DD')`;

    return db
      .select({
        date: orderDate,
        revenueCents: sum(orders.totalCents).mapWith(Number),
        orders: count(),
      })
      .from(orders)
      .where(
        and(
          gte(orders.createdAt, startDate),
          lte(orders.createdAt, endDate),
          inArray(orders.status, ['PAID', 'SHIPPED']),
        ),
      )
      .groupBy(orderDate)
      .orderBy(orderDate);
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

  create({
    userId,
    status,
    totalCents,
    items,
  }: CreateOrderInput): Promise<Order> {
    return db.transaction(async (tx) => {
      const [order] = await tx
        .insert(orders)
        .values({ userId, status, totalCents })
        .returning();

      await tx
        .insert(orderItems)
        .values(items.map((item) => ({ ...item, orderId: order.id })));

      if (status === 'PENDING') return order;

      for (const item of items) {
        const productIds = item.productId
          ? [item.productId]
          : (item.customBlendEssenceIds ?? []);

        for (const productId of productIds) {
          const [updatedProduct] = await tx
            .update(products)
            .set({ stock: sql`${products.stock} - ${item.quantity}` })
            .where(
              and(
                eq(products.id, productId),
                gte(products.stock, item.quantity),
              ),
            )
            .returning({ id: products.id });

          if (!updatedProduct) tx.rollback();
        }
      }

      return order;
    });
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
    status,
  }: {
    id: string;
    status: OrderEditableStatus;
  }): Promise<Order | undefined> {
    const [updated] = await db
      .update(orders)
      .set({ status })
      .where(eq(orders.id, id))
      .returning();
    return updated;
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

        for (const item of items) {
          const productIds = item.productId
            ? [item.productId]
            : (item.customBlendEssenceIds ?? []);

          for (const productId of productIds) {
            await tx
              .update(products)
              .set({ stock: sql`${products.stock} + ${item.quantity}` })
              .where(eq(products.id, productId));
          }
        }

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

          const items = await tx
            .select()
            .from(orderItems)
            .where(eq(orderItems.orderId, orderId));

          for (const item of items) {
            const productIds = item.productId
              ? [item.productId]
              : (item.customBlendEssenceIds ?? []);

            for (const productId of productIds) {
              const [updated] = await tx
                .update(products)
                .set({ stock: sql`${products.stock} - ${item.quantity}` })
                .where(
                  and(
                    eq(products.id, productId),
                    gte(products.stock, item.quantity),
                  ),
                )
                .returning({ id: products.id });

              if (!updated) tx.rollback();
            }
          }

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
