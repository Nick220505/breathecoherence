import 'server-only';

import { asc, desc, eq, lte } from 'drizzle-orm';

import { categories } from '@/features/categories/schema';
import { orderItems } from '@/features/orders/schema';
import { db } from '@/lib/drizzle';

import { LOW_STOCK_THRESHOLD } from './constants';
import { products, type Product, type ProductInsert } from './schema';
import type {
  CatalogProductWithCategory,
  LowStockProduct,
  ProductStockInfo,
  ProductStockLevel,
  ProductWithCategory,
} from './types';

const productWithCategoryColumns = {
  id: products.id,
  name: products.name,
  description: products.description,
  priceCents: products.priceCents,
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
};

export const productRepository = {
  findMany(): Promise<ProductWithCategory[]> {
    return db
      .select(productWithCategoryColumns)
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

  findCatalog(): Promise<CatalogProductWithCategory[]> {
    return db
      .select({
        id: products.id,
        name: products.name,
        description: products.description,
        priceCents: products.priceCents,
        stock: products.stock,
        category: productWithCategoryColumns.category,
      })
      .from(products)
      .leftJoin(categories, eq(products.categoryId, categories.id))
      .orderBy(asc(products.name));
  },

  findStockLevels(): Promise<ProductStockLevel[]> {
    return db
      .select({
        id: products.id,
        name: products.name,
        stock: products.stock,
      })
      .from(products)
      .orderBy(asc(products.stock));
  },

  findLowStock(): Promise<LowStockProduct[]> {
    return db
      .select({
        id: products.id,
        name: products.name,
        stock: products.stock,
        updatedAt: products.updatedAt,
      })
      .from(products)
      .where(lte(products.stock, LOW_STOCK_THRESHOLD))
      .orderBy(asc(products.stock), asc(products.name));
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
        priceCents: products.priceCents,
      })
      .from(products)
      .where(eq(products.id, id));
    return product;
  },

  async findByName(name: string): Promise<Product | undefined> {
    const [product] = await db
      .select()
      .from(products)
      .where(eq(products.name, name));
    return product;
  },

  async hasOrders(productId: string): Promise<boolean> {
    const orderItemCount = await db.$count(
      orderItems,
      eq(orderItems.productId, productId),
    );
    return orderItemCount > 0;
  },

  async create(data: ProductInsert): Promise<Product | undefined> {
    const [created] = await db
      .insert(products)
      .values(data)
      .onConflictDoNothing({ target: products.name })
      .returning();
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
