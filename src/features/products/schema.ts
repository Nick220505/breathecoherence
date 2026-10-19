import { sql } from 'drizzle-orm';
import {
  check,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  varchar,
} from 'drizzle-orm/pg-core';

import { categories } from '@/features/categories/schema';

export const products = pgTable(
  'products',
  {
    id: varchar('id', { length: 255 })
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    name: varchar('name', { length: 255 }).notNull().unique(),
    description: text('description').notNull(),
    priceCents: integer('price_cents').notNull(),
    stock: integer('stock').notNull(),
    imageBase64: text('image_base64'),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at')
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
    categoryId: varchar('category_id', { length: 255 })
      .notNull()
      .references(() => categories.id),
  },
  (table) => [
    check('stock_non_negative', sql`${table.stock} >= 0`),
    check('price_cents_non_negative', sql`${table.priceCents} >= 0`),
    index('products_category_id_idx').on(table.categoryId),
  ],
);

export type Product = typeof products.$inferSelect;
export type ProductInsert = typeof products.$inferInsert;
