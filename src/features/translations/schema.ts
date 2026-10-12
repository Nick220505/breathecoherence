import {
  index,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from 'drizzle-orm/pg-core';

export const translations = pgTable(
  'translations',
  {
    id: varchar('id', { length: 255 })
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    entityType: varchar('entity_type', { length: 255 }).notNull(),
    entityId: varchar('entity_id', { length: 255 }).notNull(),
    locale: varchar('locale', { length: 255 }).notNull(),
    field: varchar('field', { length: 255 }).notNull(),
    value: text('value').notNull(),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at')
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    uniqueIndex('unique_translation').on(
      t.entityType,
      t.entityId,
      t.locale,
      t.field,
    ),
    index('translation_index').on(t.entityType, t.entityId, t.locale),
  ],
);

export type Translation = typeof translations.$inferSelect;
export type TranslationInsert = typeof translations.$inferInsert;
