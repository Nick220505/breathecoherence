import 'server-only';

import { eq, sql } from 'drizzle-orm';
import { db } from '@/lib/drizzle';
import { categories, type CategoryInsert } from './schema';
import { products } from '@/features/product/schema';

export const categoryRepository = {
  findMany() {
    return db
      .select()
      .from(categories)
      .orderBy(sql`${categories.createdAt} desc`);
  },

  async findById(id: string) {
    const [category] = await db
      .select()
      .from(categories)
      .where(eq(categories.id, id));
    return category;
  },

  async count() {
    return db.$count(categories);
  },

  async hasProducts(categoryId: string) {
    const count = await db.$count(
      products,
      eq(products.categoryId, categoryId),
    );
    return count > 0;
  },

  async create(data: CategoryInsert) {
    const [created] = await db.insert(categories).values(data).returning();
    return created;
  },

  async update(id: string, data: Partial<CategoryInsert>) {
    const [updated] = await db
      .update(categories)
      .set(data)
      .where(eq(categories.id, id))
      .returning();
    return updated;
  },

  async delete(id: string) {
    const [deleted] = await db
      .delete(categories)
      .where(eq(categories.id, id))
      .returning();
    return deleted;
  },
};
