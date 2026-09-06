import 'server-only';

import { eq, and } from 'drizzle-orm';
import { db } from '@/lib/drizzle';
import {
  translations,
  type Translation,
  type TranslationInsert,
} from './schema';

export const translationRepository = {
  findMany(
    entityType: string,
    entityId: string,
    locale: string,
  ): Promise<Translation[]> {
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

  async findByField(
    entityType: string,
    entityId: string,
    locale: string,
    field: string,
  ): Promise<Translation | null> {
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

  createMany(translationData: Array<TranslationInsert>) {
    return db.insert(translations).values(translationData);
  },

  async upsert(
    entityType: string,
    entityId: string,
    locale: string,
    field: string,
    value: string,
  ): Promise<Translation> {
    const existing = await this.findByField(
      entityType,
      entityId,
      locale,
      field,
    );

    if (existing) {
      const [updated] = await db
        .update(translations)
        .set({ value, updatedAt: new Date() })
        .where(eq(translations.id, existing.id))
        .returning();
      return updated;
    }

    const [created] = await db
      .insert(translations)
      .values({
        entityType,
        entityId,
        locale,
        field,
        value,
      })
      .returning();
    return created;
  },

  deleteMany(entityType: string, entityId: string) {
    return db
      .delete(translations)
      .where(
        and(
          eq(translations.entityType, entityType),
          eq(translations.entityId, entityId),
        ),
      );
  },
};
