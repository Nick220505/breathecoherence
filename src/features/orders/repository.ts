import 'server-only';

import { and, desc, eq, gte, lte, sql } from 'drizzle-orm';
import { db } from '@/lib/drizzle';
import {
  orderItems,
  orders,
  returnRequests,
  type Order,
  type OrderItemInsert,
  type ReturnRequest,
} from './schema';
import { products } from '@/features/products/schema';
import { InsufficientStockError } from '@/features/products/errors';
import { users } from '@/features/users/schema';
import type {
  CreateOrderItem,
  OrderWithUser,
  OrderWithItems,
  OrderWithItemsAndProducts,
  ReturnRequestWithCustomer,
} from './types';
import type { OrderEditableStatus } from './validators';

export const orderRepository = {
  async findMany(limit?: number, userId?: string): Promise<OrderWithUser[]> {
    const query = db
      .select({
        id: orders.id,
        total: orders.total,
        status: orders.status,
        createdAt: orders.createdAt,
        user: users.email,
        itemCount: db.$count(orderItems, eq(orderItems.orderId, orders.id)),
      })
      .from(orders)
      .leftJoin(users, eq(orders.userId, users.id))
      .orderBy(desc(orders.createdAt));

    if (userId) {
      return query.where(eq(orders.userId, userId));
    }

    if (limit) {
      return query.limit(limit);
    }
    return query;
  },

  async count(): Promise<number> {
    return db.$count(orders);
  },

  async findManyInDateRange(
    startDate: Date,
    endDate: Date,
  ): Promise<OrderWithUser[]> {
    return db
      .select({
        id: orders.id,
        total: orders.total,
        status: orders.status,
        createdAt: orders.createdAt,
        user: users.email,
        itemCount: db.$count(orderItems, eq(orderItems.orderId, orders.id)),
      })
      .from(orders)
      .leftJoin(users, eq(orders.userId, users.id))
      .where(
        and(gte(orders.createdAt, startDate), lte(orders.createdAt, endDate)),
      )
      .orderBy(desc(orders.createdAt));
  },

  async updateStatus(id: string, status: OrderEditableStatus): Promise<Order> {
    const [updated] = await db
      .update(orders)
      .set({ status, updatedAt: new Date() })
      .where(eq(orders.id, id))
      .returning();
    return updated;
  },

  async findReturnRequestByOrder(
    orderId: string,
    requesterId?: string,
  ): Promise<ReturnRequest | null> {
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

    return request ?? null;
  },

  async findReturnRequestById(id: string): Promise<ReturnRequest | null> {
    const [request] = await db
      .select()
      .from(returnRequests)
      .where(eq(returnRequests.id, id));

    return request ?? null;
  },

  async createReturnRequest(data: {
    orderId: string;
    requesterId: string;
    reason: string;
  }): Promise<ReturnRequest | null> {
    const [created] = await db
      .insert(returnRequests)
      .values(data)
      .onConflictDoNothing({ target: returnRequests.orderId })
      .returning();

    return created ?? null;
  },

  async findReturnRequestsForUser(
    requesterId: string,
  ): Promise<ReturnRequestWithCustomer[]> {
    return db
      .select({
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
      })
      .from(returnRequests)
      .innerJoin(users, eq(returnRequests.requesterId, users.id))
      .where(eq(returnRequests.requesterId, requesterId))
      .orderBy(desc(returnRequests.createdAt));
  },

  async findPendingReturnRequests(): Promise<ReturnRequestWithCustomer[]> {
    return db
      .select({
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
      })
      .from(returnRequests)
      .innerJoin(users, eq(returnRequests.requesterId, users.id))
      .where(eq(returnRequests.status, 'REQUESTED'))
      .orderBy(desc(returnRequests.createdAt));
  },

  async resolveReturnRequest(
    id: string,
    reviewerId: string,
    status: 'APPROVED' | 'REJECTED',
  ): Promise<ReturnRequest | null> {
    return db.transaction(async (tx) => {
      const [request] = await tx
        .select()
        .from(returnRequests)
        .where(eq(returnRequests.id, id))
        .for('update');

      if (!request || request.status !== 'REQUESTED') return null;

      if (status === 'APPROVED') {
        const [order] = await tx
          .select()
          .from(orders)
          .where(eq(orders.id, request.orderId))
          .for('update');

        if (!order || !['PAID', 'SHIPPED'].includes(order.status)) {
          return null;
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
          .set({ status: 'RETURNED', updatedAt: new Date() })
          .where(eq(orders.id, request.orderId));
      }

      const [updatedRequest] = await tx
        .update(returnRequests)
        .set({
          status,
          reviewedById: reviewerId,
          reviewedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(returnRequests.id, id))
        .returning();

      return updatedRequest ?? null;
    });
  },

  async createOrder(
    userId: string,
    total: number,
    items: CreateOrderItem[],
  ): Promise<Order> {
    const [order] = await db
      .insert(orders)
      .values({
        userId,
        status: 'PENDING',
        total,
      })
      .returning();

    await db.insert(orderItems).values(
      items.map((item): OrderItemInsert => ({
        orderId: order.id,
        productId: item.productId,
        productName: item.productName,
        productDescription: item.productDescription,
        productImageBase64: item.productImageBase64,
        customBlendEssenceIds: item.customBlendEssenceIds,
        quantity: item.quantity,
        price: item.price,
      })),
    );

    return order;
  },

  async findUniqueWithItems(
    id: string,
    userId?: string,
  ): Promise<OrderWithItemsAndProducts | null> {
    const [order] = await db
      .select()
      .from(orders)
      .where(
        userId
          ? and(eq(orders.id, id), eq(orders.userId, userId))
          : eq(orders.id, id),
      );

    if (!order) return null;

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

  async executePaymentTransaction(
    orderId: string,
  ): Promise<OrderWithItems | null> {
    return db.transaction(async (tx) => {
      const [order] = await tx
        .select()
        .from(orders)
        .where(eq(orders.id, orderId));

      if (!order) return null;

      const items = await tx
        .select()
        .from(orderItems)
        .where(eq(orderItems.orderId, orderId));

      await tx
        .update(orders)
        .set({ status: 'PAID', updatedAt: new Date() })
        .where(eq(orders.id, orderId));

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

          if (!updated) {
            throw new InsufficientStockError();
          }
        }
      }

      return { ...order, items };
    });
  },
};
