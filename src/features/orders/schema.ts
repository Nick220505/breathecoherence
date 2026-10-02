import {
  doublePrecision,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  varchar,
} from 'drizzle-orm/pg-core';

import { products } from '@/features/products/schema';
import { users } from '@/features/users/schema';

export const orderStatusEnum = pgEnum('order_status', [
  'PENDING',
  'PAID',
  'SHIPPED',
  'RETURNED',
]);

export const orders = pgTable('orders', {
  id: varchar('id', { length: 255 })
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  userId: varchar('user_id', { length: 255 })
    .notNull()
    .references(() => users.id),
  status: orderStatusEnum('status').notNull().default('PENDING'),
  total: doublePrecision('total').notNull(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

export type Order = typeof orders.$inferSelect;
export type OrderInsert = typeof orders.$inferInsert;

export const orderItems = pgTable('order_items', {
  id: varchar('id', { length: 255 })
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  orderId: varchar('order_id', { length: 255 })
    .notNull()
    .references(() => orders.id),
  productId: varchar('product_id', { length: 255 }).references(
    () => products.id,
  ),
  productName: varchar('product_name', { length: 255 }).notNull(),
  productDescription: text('product_description'),
  productImageBase64: text('product_image_base64'),
  customBlendEssenceIds: jsonb('custom_blend_essence_ids').$type<string[]>(),
  quantity: integer('quantity').notNull(),
  price: doublePrecision('price').notNull(),
});

export type OrderItem = typeof orderItems.$inferSelect;
export type OrderItemInsert = typeof orderItems.$inferInsert;
