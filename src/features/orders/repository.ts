import 'server-only';

import {
  and,
  desc,
  eq,
  gte,
  lte,
  sql,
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
  type ReturnRequest,
} from './schema';
import type {
  CreateOrderInput,
  OrderDateRange,
  OrderFilters,
  OrderItemWithProduct,
  OrderWithItemsAndProducts,
  OrderWithUser,
  PaymentTransactionResult,
  ReturnRequestWithCustomer,
} from './types';
import type { OrderEditableStatus } from './validators';

const orderWithUserColumns = {
  id: orders.id,
  total: orders.total,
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

  findManyInDateRange({
    startDate,
    endDate,
  }: OrderDateRange): Promise<OrderWithUser[]> {
    return db
      .select(orderWithUserColumns)
      .from(orders)
      .leftJoin(users, eq(orders.userId, users.id))
      .where(
        and(gte(orders.createdAt, startDate), lte(orders.createdAt, endDate)),
      )
      .orderBy(desc(orders.createdAt));
  },

  findPaidOrdersInDateRange({
    startDate,
    endDate,
  }: OrderDateRange): Promise<OrderWithUser[]> {
    return db
      .select(orderWithUserColumns)
      .from(orders)
      .leftJoin(users, eq(orders.userId, users.id))
      .where(
        and(
          gte(orders.createdAt, startDate),
          lte(orders.createdAt, endDate),
          sql`${orders.status} IN ('PAID', 'SHIPPED')`,
        ),
      )
      .orderBy(desc(orders.createdAt));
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
        price: orderItems.price,
        createdAt: orderItems.createdAt,
        updatedAt: orderItems.updatedAt,
        product: {
          id: products.id,
          name: products.name,
          description: products.description,
          price: products.price,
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

  create({ userId, total, items }: CreateOrderInput): Promise<Order> {
    return db.transaction(async (tx) => {
      const [order] = await tx
        .insert(orders)
        .values({ userId, status: 'PENDING', total })
        .returning();

      await tx
        .insert(orderItems)
        .values(items.map((item) => ({ ...item, orderId: order.id })));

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
  }): Promise<OrderWithItemsAndProducts | undefined> {
    const updatedOrder = db
      .$with('updated_order')
      .as(
        db.update(orders).set({ status }).where(eq(orders.id, id)).returning(),
      );

    const orderItemRows = await db
      .with(updatedOrder)
      .select({
        id: updatedOrder.id,
        userId: updatedOrder.userId,
        status: updatedOrder.status,
        total: updatedOrder.total,
        createdAt: updatedOrder.createdAt,
        updatedAt: updatedOrder.updatedAt,
        item: {
          id: orderItems.id,
          orderId: orderItems.orderId,
          productId: orderItems.productId,
          productName: orderItems.productName,
          productDescription: orderItems.productDescription,
          productImageBase64: orderItems.productImageBase64,
          customBlendEssenceIds: orderItems.customBlendEssenceIds,
          quantity: orderItems.quantity,
          price: orderItems.price,
          createdAt: orderItems.createdAt,
          updatedAt: orderItems.updatedAt,
        },
        product: {
          id: products.id,
          name: products.name,
          description: products.description,
          price: products.price,
          imageBase64: products.imageBase64,
          categoryId: products.categoryId,
        },
      })
      .from(updatedOrder)
      .leftJoin(orderItems, eq(orderItems.orderId, updatedOrder.id))
      .leftJoin(products, eq(orderItems.productId, products.id));

    if (orderItemRows.length === 0) return undefined;

    const [orderRow] = orderItemRows;

    const items: OrderItemWithProduct[] = [];
    for (const row of orderItemRows) {
      if (row.item !== null) {
        items.push({ ...row.item, product: row.product });
      }
    }

    return { ...orderRow, items };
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
