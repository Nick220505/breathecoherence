import 'server-only';

import { desc, eq } from 'drizzle-orm';

import { categories } from '@/features/categories/schema';
import { orderItems } from '@/features/orders/schema';
import { db } from '@/lib/drizzle';

import { products, type Product, type ProductInsert } from './schema';
import type {
  ProductStockInfo,
  ProductWithCategory,
  ProductWithoutImage,
} from './types';

const productWithoutImageColumns = {
  id: products.id,
  name: products.name,
  description: products.description,
  price: products.price,
  stock: products.stock,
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
};

const productWithCategoryColumns = {
  ...productWithoutImageColumns,
  imageBase64: products.imageBase64,
};

export const productRepository = {
  findMany(): Promise<ProductWithCategory[]> {
    return db
      .select(productWithCategoryColumns)
      .from(products)
      .leftJoin(categories, eq(products.categoryId, categories.id))
      .orderBy(desc(products.createdAt));
  },

  findManyWithoutImages(): Promise<ProductWithoutImage[]> {
    return db
      .select(productWithoutImageColumns)
      .from(products)
      .leftJoin(categories, eq(products.categoryId, categories.id))
      .orderBy(desc(products.createdAt));
  },

  findByCategory(categoryName: string): Promise<ProductWithCategory[]> {
    return db
      .select(productWithCategoryColumns)
      .from(products)
      .leftJoin(categories, eq(products.categoryId, categories.id))
      .where(eq(categories.name, categoryName))
      .orderBy(desc(products.createdAt));
  },

  count(): Promise<number> {
    return db.$count(products);
  },

  async findById(id: string): Promise<ProductWithCategory | undefined> {
    const [product] = await db
      .select(productWithCategoryColumns)
      .from(products)
      .leftJoin(categories, eq(products.categoryId, categories.id))
      .where(eq(products.id, id));
    return product;
  },

  async findByIdWithStock(id: string): Promise<ProductStockInfo | undefined> {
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

  async hasOrders(productId: string): Promise<boolean> {
    const orderItemCount = await db.$count(
      orderItems,
      eq(orderItems.productId, productId),
    );
    return orderItemCount > 0;
  },

  async create(data: ProductInsert): Promise<Product> {
    const [created] = await db.insert(products).values(data).returning();
    return created;
  },

  async update(
    id: string,
    data: Partial<ProductInsert>,
  ): Promise<Product | undefined> {
    const [updated] = await db
      .update(products)
      .set(data)
      .where(eq(products.id, id))
      .returning();
    return updated;
  },

  async delete(id: string): Promise<Product | undefined> {
    const [deleted] = await db
      .delete(products)
      .where(eq(products.id, id))
      .returning();
    return deleted;
  },
};
