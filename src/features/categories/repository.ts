import 'server-only';

import { desc, eq } from 'drizzle-orm';

import { products } from '@/features/products/schema';
import { db } from '@/lib/drizzle';

import { categories, type Category, type CategoryInsert } from './schema';

export const categoryRepository = {
  findMany(): Promise<Category[]> {
    return db.select().from(categories).orderBy(desc(categories.createdAt));
  },

  count(): Promise<number> {
    return db.$count(categories);
  },

  async findById(id: string): Promise<Category | undefined> {
    const [category] = await db
      .select()
      .from(categories)
      .where(eq(categories.id, id));
    return category;
  },

  async findByName(name: string): Promise<Category | undefined> {
    const [category] = await db
      .select()
      .from(categories)
      .where(eq(categories.name, name));
    return category;
  },

  async findBySlug(slug: string): Promise<Category | undefined> {
    const [category] = await db
      .select()
      .from(categories)
      .where(eq(categories.slug, slug));
    return category;
  },

  async hasProducts(categoryId: string): Promise<boolean> {
    const productCount = await db.$count(
      products,
      eq(products.categoryId, categoryId),
    );
    return productCount > 0;
  },

  async create(data: CategoryInsert): Promise<Category | undefined> {
    const [created] = await db
      .insert(categories)
      .values(data)
      .onConflictDoNothing({ target: categories.name })
      .returning();
    return created;
  },

  async update(
    id: string,
    data: Partial<CategoryInsert>,
  ): Promise<Category | undefined> {
    const [updated] = await db
      .update(categories)
      .set(data)
      .where(eq(categories.id, id))
      .returning();
    return updated;
  },

  async delete(id: string): Promise<Category | undefined> {
    const [deleted] = await db
      .delete(categories)
      .where(eq(categories.id, id))
      .returning();
    return deleted;
  },
};
