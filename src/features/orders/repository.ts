import 'server-only';

import { desc, eq, sql, and, gte, lte } from 'drizzle-orm';
import { db } from '@/lib/drizzle';
import { orderItems, orders, type Order, type OrderItemInsert } from './schema';
import { products } from '@/features/products/schema';
import { InsufficientStockError } from '@/features/products/errors';
import { users } from '@/features/users/schema';
import type {
  CreateOrderItem,
  OrderWithUser,
  OrderWithItems,
  OrderWithItemsAndProducts,
} from './types';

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

  async updateStatus(
    id: string,
    status: 'PENDING' | 'PAID' | 'SHIPPED' | 'RETURNED',
  ): Promise<Order> {
    const [updated] = await db
      .update(orders)
      .set({ status, updatedAt: new Date() })
      .where(eq(orders.id, id))
      .returning();
    return updated;
  },

  async processReturn(orderId: string): Promise<Order | null> {
    return db.transaction(async (tx) => {
      const [order] = await tx
        .select()
        .from(orders)
        .where(eq(orders.id, orderId));

      if (!order) return null;

      if (order.status === 'RETURNED') {
        return order;
      }

      const items = await tx
        .select()
        .from(orderItems)
        .where(eq(orderItems.orderId, orderId));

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

      const [updated] = await tx
        .update(orders)
        .set({ status: 'RETURNED', updatedAt: new Date() })
        .where(eq(orders.id, orderId))
        .returning();

      return updated;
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
