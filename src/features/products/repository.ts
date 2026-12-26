import 'server-only';

import { and, asc, desc, eq, inArray, or, sql } from 'drizzle-orm';

import { categories } from '@/features/categories/schema';
import { orderItems } from '@/features/orders/schema';
import { db } from '@/lib/drizzle';

import { products, type Product, type ProductInsert } from './schema';
import type {
  CatalogProductWithCategory,
  LiveProduct,
  ProductFilters,
  ProductName,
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
  minStock: products.minStock,
  isActive: products.isActive,
  imageUrl: products.imageUrl,
  createdAt: products.createdAt,
  updatedAt: products.updatedAt,
  categoryId: products.categoryId,
  category: {
    id: categories.id,
    name: categories.name,
    description: categories.description,
    slug: categories.slug,
    createdAt: categories.createdAt,
    updatedAt: categories.updatedAt,
  },
};

export const productRepository = {
  findMany({ isActive }: ProductFilters = {}): Promise<ProductWithCategory[]> {
    return db
      .select(productWithCategoryColumns)
      .from(products)
      .leftJoin(categories, eq(products.categoryId, categories.id))
      .where(
        isActive === undefined ? undefined : eq(products.isActive, isActive),
      )
      .orderBy(desc(products.createdAt));
  },

  findLive(): Promise<LiveProduct[]> {
    return db
      .select({
        id: products.id,
        stock: products.stock,
        priceCents: products.priceCents,
      })
      .from(products)
      .where(eq(products.isActive, true));
  },

  findCatalog(): Promise<CatalogProductWithCategory[]> {
    return db
      .select({
        id: products.id,
        name: products.name,
        description: products.description,
        priceCents: products.priceCents,
        stock: products.stock,
        imageUrl: products.imageUrl,
        category: productWithCategoryColumns.category,
      })
      .from(products)
      .leftJoin(categories, eq(products.categoryId, categories.id))
      .where(eq(products.isActive, true))
      .orderBy(asc(products.name));
  },

  findStockLevels(): Promise<ProductStockLevel[]> {
    return db
      .select({
        id: products.id,
        name: products.name,
        stock: products.stock,
        minStock: products.minStock,
        updatedAt: products.updatedAt,
      })
      .from(products)
      .where(eq(products.isActive, true))
      .orderBy(asc(products.stock), asc(products.name));
  },

  findNames(ids: string[]): Promise<ProductName[]> {
    return db
      .select({ id: products.id, name: products.name })
      .from(products)
      .where(inArray(products.id, ids));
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
        categorySlug: categories.slug,
      })
      .from(products)
      .leftJoin(categories, eq(products.categoryId, categories.id))
      .where(and(eq(products.id, id), eq(products.isActive, true)));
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
      or(
        eq(orderItems.productId, productId),
        sql`${orderItems.customBlendEssenceIds} @> ${JSON.stringify([productId])}::jsonb`,
      ),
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
    expectedStock?: number,
  ): Promise<Product | undefined> {
    const [updated] = await db
      .update(products)
      .set(data)
      .where(
        and(
          eq(products.id, id),
          expectedStock === undefined
            ? undefined
            : eq(products.stock, expectedStock),
        ),
      )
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
