import 'server-only';

import { and, eq, inArray } from 'drizzle-orm';

import { db } from '@/lib/drizzle';

import {
  translations,
  type Translation,
  type TranslationInsert,
} from './schema';
import type {
  TranslationBatchKey,
  TranslationFieldKey,
  TranslationLocaleKey,
} from './types';

export const translationRepository = {
  findMany({
    entityType,
    entityId,
    locale,
  }: TranslationLocaleKey): Promise<Translation[]> {
    return db
      .select()
      .from(translations)
      .where(
        and(
          eq(translations.entityType, entityType),
          eq(translations.entityId, entityId),
          eq(translations.locale, locale),
        ),
      );
  },

  findManyByEntities({
    entityType,
    entityIds,
    locale,
  }: TranslationBatchKey): Promise<Translation[]> {
    return db
      .select()
      .from(translations)
      .where(
        and(
          eq(translations.entityType, entityType),
          inArray(translations.entityId, entityIds),
          eq(translations.locale, locale),
        ),
      );
  },

  async createMany(translationData: TranslationInsert[]): Promise<void> {
    await db.insert(translations).values(translationData);
  },

  async upsert(data: TranslationFieldKey & { value: string }): Promise<void> {
    await db
      .insert(translations)
      .values(data)
      .onConflictDoUpdate({
        target: [
          translations.entityType,
          translations.entityId,
          translations.locale,
          translations.field,
        ],
        set: { value: data.value, updatedAt: new Date() },
      });
  },

  async deleteMany({
    entityType,
    entityId,
  }: Pick<TranslationLocaleKey, 'entityType' | 'entityId'>): Promise<void> {
    await db
      .delete(translations)
      .where(
        and(
          eq(translations.entityType, entityType),
          eq(translations.entityId, entityId),
        ),
      );
  },
};
