import {
  doublePrecision,
  integer,
  pgTable,
  text,
  timestamp,
  varchar,
} from 'drizzle-orm/pg-core';

import { categories } from '@/features/categories/schema';

export const products = pgTable('products', {
  id: varchar('id', { length: 255 })
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  name: varchar('name', { length: 255 }).notNull().unique(),
  description: text('description').notNull(),
  price: doublePrecision('price').notNull(),
  stock: integer('stock').notNull(),
  imageBase64: text('image_base64'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
  categoryId: varchar('category_id', { length: 255 })
    .notNull()
    .references(() => categories.id),
});

export type Product = typeof products.$inferSelect;
export type ProductInsert = typeof products.$inferInsert;
