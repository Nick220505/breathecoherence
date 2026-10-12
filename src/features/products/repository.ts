import 'server-only';

import { desc, eq } from 'drizzle-orm';
import { db } from '@/lib/drizzle';
import { categories } from '@/features/categories/schema';
import { orderItems } from '@/features/orders/schema';
import { products, type Product, type ProductInsert } from './schema';
import type { ProductWithCategory, ProductStockInfo } from './types';

export const productRepository = {
  findMany(): Promise<ProductWithCategory[]> {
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
      .orderBy(desc(products.createdAt));
  },

  findByCategory(categoryName: string): Promise<ProductWithCategory[]> {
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
      .orderBy(desc(products.createdAt));
  },

  async findById(id: string): Promise<ProductWithCategory | null> {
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

  async count(): Promise<number> {
    return db.$count(products);
  },

  async hasOrders(productId: string): Promise<boolean> {
    const count = await db.$count(
      orderItems,
      eq(orderItems.productId, productId),
    );
    return count > 0;
  },

  async create(data: ProductInsert): Promise<Product> {
    const [created] = await db.insert(products).values(data).returning();
    return created;
  },

  async update(id: string, data: Partial<ProductInsert>): Promise<Product> {
    const [updated] = await db
      .update(products)
      .set(data)
      .where(eq(products.id, id))
      .returning();
    return updated;
  },

  async delete(id: string): Promise<Product> {
    const [deleted] = await db
      .delete(products)
      .where(eq(products.id, id))
      .returning();
    return deleted;
  },

  async findByIdWithStock(id: string): Promise<ProductStockInfo | null> {
    const [product] = await db
      .select({
        stock: products.stock,
        name: products.name,
        description: products.description,
        price: products.price,
      })
      .from(products)
      .where(eq(products.id, id));
    return product;
  },
};
