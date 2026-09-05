import 'server-only';

import { eq, sql } from 'drizzle-orm';
import { db } from '@/lib/drizzle';
import { categories } from '@/features/category/schema';
import { orderItems } from '@/features/order/schema';
import { products, type ProductInsert } from './schema';

export const productRepository = {
  findMany() {
    return db
      .select({
        id: products.id,
        name: products.name,
        description: products.description,
        price: products.price,
        stock: products.stock,
        imageBase64: products.imageBase64,
        createdAt: products.createdAt,
        updatedAt: products.updatedAt,
        categoryId: products.categoryId,
        category: {
          id: categories.id,
          name: categories.name,
          description: categories.description,
          createdAt: categories.createdAt,
          updatedAt: categories.updatedAt,
        },
      })
      .from(products)
      .leftJoin(categories, eq(products.categoryId, categories.id))
      .orderBy(sql`${products.createdAt} desc`);
  },

  findByCategory(categoryName: string) {
    return db
      .select({
        id: products.id,
        name: products.name,
        description: products.description,
        price: products.price,
        stock: products.stock,
        imageBase64: products.imageBase64,
        createdAt: products.createdAt,
        updatedAt: products.updatedAt,
        categoryId: products.categoryId,
        category: {
          id: categories.id,
          name: categories.name,
          description: categories.description,
          createdAt: categories.createdAt,
          updatedAt: categories.updatedAt,
        },
      })
      .from(products)
      .leftJoin(categories, eq(products.categoryId, categories.id))
      .where(eq(categories.name, categoryName))
      .orderBy(sql`${products.createdAt} desc`);
  },

  async findById(id: string) {
    const [product] = await db
      .select({
        id: products.id,
        name: products.name,
        description: products.description,
        price: products.price,
        stock: products.stock,
        imageBase64: products.imageBase64,
        createdAt: products.createdAt,
        updatedAt: products.updatedAt,
        categoryId: products.categoryId,
        category: {
          id: categories.id,
          name: categories.name,
          description: categories.description,
          createdAt: categories.createdAt,
          updatedAt: categories.updatedAt,
        },
      })
      .from(products)
      .leftJoin(categories, eq(products.categoryId, categories.id))
      .where(eq(products.id, id));
    return product;
  },

  async count() {
    return db.$count(products);
  },

  async hasOrders(productId: string) {
    const count = await db.$count(
      orderItems,
      eq(orderItems.productId, productId),
    );
    return count > 0;
  },

  async create(data: ProductInsert) {
    const [created] = await db.insert(products).values(data).returning();
    return created;
  },

  async update(id: string, data: Partial<ProductInsert>) {
    const [updated] = await db
      .update(products)
      .set(data)
      .where(eq(products.id, id))
      .returning();
    return updated;
  },

  async delete(id: string) {
    const [deleted] = await db
      .delete(products)
      .where(eq(products.id, id))
      .returning();
    return deleted;
  },

  async findByIdWithStock(id: string) {
    const [product] = await db
      .select({ stock: products.stock, name: products.name })
      .from(products)
      .where(eq(products.id, id));
    return product;
  },
};
