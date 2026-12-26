import { beforeEach, describe, expect, test, vi } from 'vitest';

import { db } from '@/lib/drizzle';

import { translationRepository } from './repository';
import { translations, type TranslationInsert } from './schema';

vi.mock('server-only', () => ({}));

const buildTranslation = (
  overrides: Partial<TranslationInsert> = {},
): TranslationInsert => ({
  entityType: 'product',
  entityId: 'cube',
  locale: 'es',
  field: 'name',
  value: 'Cubo',
  ...overrides,
});

const findValues = async (
  entityIds: string[],
  { entityType = 'product', locale = 'es' } = {},
) => {
  const found = await translationRepository.findManyByEntities({
    entityType,
    entityIds,
    locale,
  });
  return found.map(({ value }) => value).sort();
};

beforeEach(async () => {
  await db.delete(translations);
});

describe('saving translations', () => {
  test('replaces the text of a field instead of repeating it', async () => {
    const past = new Date('2020-01-01T00:00:00Z');
    await translationRepository.upsertMany([
      buildTranslation({ updatedAt: past }),
      buildTranslation({ field: 'description', value: 'Una figura' }),
    ]);

    await translationRepository.upsertMany([
      buildTranslation({ value: 'Cubo de resina' }),
    ]);

    expect(await findValues(['cube'])).toEqual([
      'Cubo de resina',
      'Una figura',
    ]);
    const [name] = await db
      .select()
      .from(translations)
      .orderBy(translations.value);
    expect(name.updatedAt.getTime()).toBeGreaterThan(past.getTime());
  });

  test('two people who save the same field at once leave one text', async () => {
    await Promise.all([
      translationRepository.upsertMany([buildTranslation({ value: 'First' })]),
      translationRepository.upsertMany([buildTranslation({ value: 'Second' })]),
    ]);

    expect(await findValues(['cube'])).toHaveLength(1);
  });
});

describe('finding and deleting translations', () => {
  beforeEach(async () => {
    await translationRepository.upsertMany([
      buildTranslation(),
      buildTranslation({ entityId: 'sphere', value: 'Esfera' }),
      buildTranslation({ entityId: 'pyramid', value: 'Pirámide' }),
      buildTranslation({ locale: 'en', value: 'Cube' }),
      buildTranslation({ entityType: 'category', value: 'Categoría' }),
    ]);
  });

  test('gives only the texts of those products in that language', async () => {
    expect(await findValues(['cube', 'sphere'])).toEqual(['Cubo', 'Esfera']);
    expect(await findValues(['cube'], { locale: 'en' })).toEqual(['Cube']);
    expect(await findValues([])).toEqual([]);
  });

  test('deletes every language of one product and nothing else', async () => {
    await translationRepository.deleteMany({
      entityType: 'product',
      entityId: 'cube',
    });

    expect(await findValues(['cube', 'sphere', 'pyramid'])).toEqual([
      'Esfera',
      'Pirámide',
    ]);
    expect(await findValues(['cube'], { locale: 'en' })).toEqual([]);
    expect(await findValues(['cube'], { entityType: 'category' })).toEqual([
      'Categoría',
    ]);
  });
});
