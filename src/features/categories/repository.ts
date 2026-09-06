import 'server-only';

import { eq, sql } from 'drizzle-orm';
import { db } from '@/lib/drizzle';
import { categories, type Category, type CategoryInsert } from './schema';
import { products } from '@/features/products/schema';

export const categoryRepository = {
  findMany(): Promise<Category[]> {
    return db
      .select()
      .from(categories)
      .orderBy(sql`${categories.createdAt} desc`);
  },

  async findById(id: string): Promise<Category | null> {
    const [category] = await db
      .select()
      .from(categories)
      .where(eq(categories.id, id));
    return category;
  },

  async count(): Promise<number> {
    return db.$count(categories);
  },

  async hasProducts(categoryId: string): Promise<boolean> {
    const count = await db.$count(
      products,
      eq(products.categoryId, categoryId),
    );
    return count > 0;
  },

  async create(data: CategoryInsert): Promise<Category> {
    const [created] = await db.insert(categories).values(data).returning();
    return created;
  },

  async update(id: string, data: Partial<CategoryInsert>): Promise<Category> {
    const [updated] = await db
      .update(categories)
      .set(data)
      .where(eq(categories.id, id))
      .returning();
    return updated;
  },

  async delete(id: string): Promise<Category> {
    const [deleted] = await db
      .delete(categories)
      .where(eq(categories.id, id))
      .returning();
    return deleted;
  },
};
