import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { categories } from '@/features/categories/schema';
import { db } from '@/lib/drizzle';
import { createTestProduct, resetDatabase } from '@/test/database/test-data';

import { DEFAULT_MIN_STOCK } from './constants';
import { products } from './schema';

vi.mock('server-only', () => ({}));

const violation = (constraint: string) => ({
  cause: { constraint_name: constraint },
});

beforeEach(resetDatabase);

describe('products table', () => {
  test('puts a new product for sale, without a photo', async () => {
    expect(await createTestProduct()).toMatchObject({
      isActive: true,
      minStock: DEFAULT_MIN_STOCK,
      imageUrl: null,
    });
  });

  test.each([
    { values: { stock: -1 }, constraint: 'stock_non_negative' },
    { values: { minStock: -1 }, constraint: 'min_stock_non_negative' },
    { values: { priceCents: -1 }, constraint: 'price_cents_non_negative' },
  ])('rejects $values', async ({ values, constraint }) => {
    await expect(createTestProduct(values)).rejects.toMatchObject(
      violation(constraint),
    );
  });

  test('never sells more units than there are', async () => {
    const { id } = await createTestProduct({ stock: 1 });

    await expect(
      db.update(products).set({ stock: -1 }).where(eq(products.id, id)),
    ).rejects.toMatchObject(violation('stock_non_negative'));
  });

  test('never repeats a name', async () => {
    await createTestProduct({ name: 'Cube' });

    await expect(createTestProduct({ name: 'Cube' })).rejects.toMatchObject(
      violation('products_name_unique'),
    );
  });

  test('keeps a category that has products', async () => {
    const { categoryId } = await createTestProduct();

    await expect(
      db.delete(categories).where(eq(categories.id, categoryId)),
    ).rejects.toMatchObject(violation('products_category_id_categories_id_fk'));
  });
});
