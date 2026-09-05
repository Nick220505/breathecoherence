import 'server-only';

import { eq, sql, and, gte, lte } from 'drizzle-orm';
import { db } from '@/lib/drizzle';
import { orderItems, orders, type OrderItemInsert } from './schema';
import { products } from '@/features/product/schema';
import { users } from '@/features/user/schema';

export const orderRepository = {
  async findMany(limit?: number) {
    const query = db
      .select({
        id: orders.id,
        total: orders.total,
        status: orders.status,
        createdAt: orders.createdAt,
        user: users.email,
      })
      .from(orders)
      .leftJoin(users, eq(orders.userId, users.id))
      .orderBy(sql`${orders.createdAt} desc`);

    if (limit) {
      return query.limit(limit);
    }
    return query;
  },

  async findById(id: string) {
    const [order] = await db.select().from(orders).where(eq(orders.id, id));

    if (!order) return null;

    const items = await db
      .select()
      .from(orderItems)
      .where(eq(orderItems.orderId, id));

    return { ...order, items };
  },

  async findByIdAndUser(id: string, userId: string) {
    const [order] = await db
      .select()
      .from(orders)
      .where(and(eq(orders.id, id), eq(orders.userId, userId)));

    if (!order) return null;

    const items = await db
      .select()
      .from(orderItems)
      .where(eq(orderItems.orderId, id));

    return { ...order, items };
  },

  async findManyByUser(userId: string) {
    const ordersList = await db
      .select()
      .from(orders)
      .where(eq(orders.userId, userId))
      .orderBy(sql`${orders.createdAt} desc`);

    const result = [];
    for (const order of ordersList) {
      const items = await db
        .select({
          id: orderItems.id,
          orderId: orderItems.orderId,
          productId: orderItems.productId,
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
        .where(eq(orderItems.orderId, order.id));
      result.push({ ...order, items });
    }

    return result;
  },

  async count() {
    return db.$count(orders);
  },

  async findManyInDateRange(startDate: Date, endDate: Date) {
    return db
      .select({
        id: orders.id,
        total: orders.total,
        status: orders.status,
        createdAt: orders.createdAt,
        user: users.email,
      })
      .from(orders)
      .leftJoin(users, eq(orders.userId, users.id))
      .where(
        and(gte(orders.createdAt, startDate), lte(orders.createdAt, endDate)),
      )
      .orderBy(sql`${orders.createdAt} desc`);
  },

  async updateStatus(id: string, status: 'PENDING' | 'PAID' | 'SHIPPED') {
    const [updated] = await db
      .update(orders)
      .set({ status, updatedAt: new Date() })
      .where(eq(orders.id, id))
      .returning();
    return updated;
  },

  async createOrder(
    userId: string,
    total: number,
    items: Array<{ productId: string; quantity: number; price: number }>,
  ) {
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
        quantity: item.quantity,
        price: item.price,
      })),
    );

    return order;
  },

  async findUniqueWithItems(id: string) {
    const [order] = await db.select().from(orders).where(eq(orders.id, id));

    if (!order) return null;

    const items = await db
      .select({
        id: orderItems.id,
        orderId: orderItems.orderId,
        productId: orderItems.productId,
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

  async updateProductStock(productId: string, quantity: number) {
    const [updated] = await db
      .update(products)
      .set({ stock: sql`${products.stock} - ${quantity}` })
      .where(eq(products.id, productId))
      .returning();
    return updated;
  },

  async executePaymentTransaction(orderId: string) {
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
        await tx
          .update(products)
          .set({ stock: sql`${products.stock} - ${item.quantity}` })
          .where(eq(products.id, item.productId));
      }

      return { ...order, items };
    });
  },
};
