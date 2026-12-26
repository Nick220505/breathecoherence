import { beforeEach, describe, expect, test, vi } from 'vitest';

import { createTestProduct, resetDatabase } from '@/test/database/test-data';

import { categoryRepository } from './repository';
import type { Category, CategoryInsert } from './schema';

vi.mock('server-only', () => ({}));

const createCategory = async (
  overrides: Partial<CategoryInsert> = {},
): Promise<Category> => {
  const category = await categoryRepository.create({
    name: 'Crystals',
    description: 'Natural stones',
    ...overrides,
  });
  if (!category) throw new Error('The test category was not created');
  return category;
};

beforeEach(resetDatabase);

describe('creating a category', () => {
  test('the same name saved twice at once is saved once', async () => {
    const category = { name: 'Crystals', description: 'Natural stones' };

    const created = await Promise.all([
      categoryRepository.create(category),
      categoryRepository.create(category),
    ]);

    expect(created.filter(Boolean)).toHaveLength(1);
    expect(await categoryRepository.count()).toBe(1);
  });

  test('a repeated address of another category is an error', async () => {
    await createCategory({ slug: 'crystals' });

    await expect(
      createCategory({ name: 'Stones', slug: 'crystals' }),
    ).rejects.toMatchObject({
      cause: { constraint_name: 'categories_slug_unique' },
    });
  });
});

describe('finding categories', () => {
  test('lists the newest first', async () => {
    await createCategory({
      name: 'Older',
      createdAt: new Date('2030-01-01T00:00:00Z'),
    });
    await createCategory({
      name: 'Newer',
      createdAt: new Date('2030-01-02T00:00:00Z'),
    });

    const categories = await categoryRepository.findMany();

    expect(categories.map(({ name }) => name)).toEqual(['Newer', 'Older']);
  });

  test('finds one by its id, name or address', async () => {
    const crystals = await createCategory({ slug: 'crystals' });
    await createCategory({ name: 'Stones', slug: 'stones' });

    expect(await categoryRepository.findById(crystals.id)).toEqual(crystals);
    expect(await categoryRepository.findByName('Crystals')).toEqual(crystals);
    expect(await categoryRepository.findBySlug('crystals')).toEqual(crystals);
  });

  test('finds nothing for a value that does not exist', async () => {
    await createCategory();

    expect(await categoryRepository.findById('missing')).toBeUndefined();
    expect(await categoryRepository.findByName('crystals')).toBeUndefined();
    expect(await categoryRepository.findBySlug('missing')).toBeUndefined();
  });

  test('knows which categories have products', async () => {
    const { categoryId } = await createTestProduct();
    const empty = await createCategory();

    expect(await categoryRepository.hasProducts(categoryId)).toBe(true);
    expect(await categoryRepository.hasProducts(empty.id)).toBe(false);
  });
});

describe('changing a category', () => {
  test('updates only that category and its date', async () => {
    const past = new Date('2020-01-01T00:00:00Z');
    const crystals = await createCategory({ updatedAt: past });
    const stones = await createCategory({ name: 'Stones', updatedAt: past });

    const updated = await categoryRepository.update(crystals.id, {
      description: 'Polished stones',
    });

    expect(updated).toMatchObject({
      name: 'Crystals',
      description: 'Polished stones',
    });
    expect(updated?.updatedAt.getTime()).toBeGreaterThan(past.getTime());
    expect(await categoryRepository.findById(stones.id)).toEqual(stones);
  });

  test('deletes only that category', async () => {
    const crystals = await createCategory();
    const stones = await createCategory({ name: 'Stones' });

    expect(await categoryRepository.delete(crystals.id)).toEqual(crystals);
    expect(await categoryRepository.findMany()).toEqual([stones]);
  });

  test('answers nothing when the category no longer exists', async () => {
    expect(
      await categoryRepository.update('missing', { name: 'Stones' }),
    ).toBeUndefined();
    expect(await categoryRepository.delete('missing')).toBeUndefined();
  });
});
