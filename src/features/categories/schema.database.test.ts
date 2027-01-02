import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { db } from '@/lib/drizzle';
import { resetDatabase } from '@/test/database/test-data';

import { categories, type CategoryInsert } from './schema';

vi.mock('server-only', () => ({}));

const createCategory = async (category: Partial<CategoryInsert> = {}) => {
  const [created] = await db
    .insert(categories)
    .values({ name: 'Crystals', description: 'Natural stones', ...category })
    .returning();
  return created;
};

beforeEach(resetDatabase);

describe('categories table', () => {
  test('creates the id and leaves the address for later', async () => {
    const crystals = await createCategory();
    const stones = await createCategory({ name: 'Stones' });

    expect(crystals.id).not.toBe(stones.id);
    expect([crystals.slug, stones.slug]).toEqual([null, null]);
  });

  test.each([
    { repeated: 'name', category: { slug: 'stones' } },
    { repeated: 'slug', category: { name: 'Stones', slug: 'crystals' } },
  ])('never repeats a $repeated', async ({ repeated, category }) => {
    await createCategory({ slug: 'crystals' });

    await expect(createCategory(category)).rejects.toMatchObject({
      cause: { constraint_name: `categories_${repeated}_unique` },
    });
  });

  test('saves when a category was changed for the last time', async () => {
    const past = new Date('2020-01-01T00:00:00Z');
    const { id } = await createCategory({ createdAt: past, updatedAt: past });

    const [updated] = await db
      .update(categories)
      .set({ description: 'Polished stones' })
      .where(eq(categories.id, id))
      .returning();

    expect(updated.createdAt).toEqual(past);
    expect(updated.updatedAt.getTime()).toBeGreaterThan(past.getTime());
  });
});
