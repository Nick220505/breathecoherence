import 'server-only';

import { and, eq } from 'drizzle-orm';

import { db } from '@/lib/drizzle';

import {
  translations,
  type Translation,
  type TranslationInsert,
} from './schema';
import type { TranslationFieldKey, TranslationLocaleKey } from './types';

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

  async findByField({
    entityType,
    entityId,
    locale,
    field,
  }: TranslationFieldKey): Promise<Translation | undefined> {
    const [translation] = await db
      .select()
      .from(translations)
      .where(
        and(
          eq(translations.entityType, entityType),
          eq(translations.entityId, entityId),
          eq(translations.locale, locale),
          eq(translations.field, field),
        ),
      );
    return translation;
  },

  async createMany(translationData: TranslationInsert[]): Promise<void> {
    await db.insert(translations).values(translationData);
  },

  async upsert(data: TranslationFieldKey & { value: string }): Promise<void> {
    const existing = await this.findByField(data);

    if (existing) {
      await db
        .update(translations)
        .set({ value: data.value, updatedAt: new Date() })
        .where(eq(translations.id, existing.id));
      return;
    }

    await db.insert(translations).values(data);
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
