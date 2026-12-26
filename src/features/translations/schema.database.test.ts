import { beforeEach, describe, expect, test, vi } from 'vitest';

import { db } from '@/lib/drizzle';

import { translations } from './schema';

vi.mock('server-only', () => ({}));

const name = {
  entityType: 'product',
  entityId: 'cube',
  locale: 'es',
  field: 'name',
  value: 'Cubo',
};

beforeEach(async () => {
  await db.delete(translations);
});

describe('translations table', () => {
  test('has one text for each field in each language', async () => {
    await db.insert(translations).values(name);

    await expect(
      db.insert(translations).values({ ...name, value: 'Otro cubo' }),
    ).rejects.toMatchObject({
      cause: { constraint_name: 'unique_translation' },
    });
  });

  test.each([
    { entityType: 'category' },
    { entityId: 'sphere' },
    { locale: 'en' },
    { field: 'description' },
  ])('accepts another text for %o', async (difference) => {
    await db.insert(translations).values([name, { ...name, ...difference }]);

    expect(await db.$count(translations)).toBe(2);
  });
});
