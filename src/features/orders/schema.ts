import { sql } from 'drizzle-orm';
import {
  check,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  varchar,
} from 'drizzle-orm/pg-core';

import { users } from '@/features/auth/schema';
import { products } from '@/features/products/schema';

export const orderStatusEnum = pgEnum('order_status', [
  'PENDING',
  'PAID',
  'SHIPPED',
  'RETURNED',
  'CANCELLED',
]);
export type OrderStatus = (typeof orderStatusEnum.enumValues)[number];

export const paymentMethodEnum = pgEnum('payment_method', [
  'CARD',
  'PAYPAL',
  'PHYSICAL',
]);
export type PaymentMethod = (typeof paymentMethodEnum.enumValues)[number];

export const orders = pgTable(
  'orders',
  {
    id: varchar('id', { length: 255 })
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    userId: varchar('user_id', { length: 255 })
      .notNull()
      .references(() => users.id),
    status: orderStatusEnum('status').notNull().default('PENDING'),
    paymentMethod: paymentMethodEnum('payment_method'),
    totalCents: integer('total_cents').notNull(),
    customerName: text('customer_name'),
    customerEmail: text('customer_email'),
    shippingAddress: text('shipping_address'),
    shippingCity: text('shipping_city'),
    shippingState: text('shipping_state'),
    shippingZipCode: text('shipping_zip_code'),
    notes: text('notes'),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at')
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    check('total_cents_non_negative', sql`${table.totalCents} >= 0`),
    index('orders_user_id_idx').on(table.userId),
  ],
);

export type Order = typeof orders.$inferSelect;

export const orderItems = pgTable(
  'order_items',
  {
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
    priceCents: integer('price_cents').notNull(),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at')
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    check('price_cents_non_negative', sql`${table.priceCents} >= 0`),
    index('order_items_order_id_idx').on(table.orderId),
    index('order_items_product_id_idx').on(table.productId),
  ],
);

export type OrderItem = typeof orderItems.$inferSelect;

export const returnRequestStatusEnum = pgEnum('return_request_status', [
  'REQUESTED',
  'APPROVED',
  'REJECTED',
]);
export type ReturnRequestStatus =
  (typeof returnRequestStatusEnum.enumValues)[number];

export const returnRequests = pgTable(
  'return_requests',
  {
    id: varchar('id', { length: 255 })
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    orderId: varchar('order_id', { length: 255 })
      .notNull()
      .unique()
      .references(() => orders.id),
    requesterId: varchar('requester_id', { length: 255 })
      .notNull()
      .references(() => users.id),
    reason: text('reason').notNull(),
    status: returnRequestStatusEnum('status').notNull().default('REQUESTED'),
    reviewedById: varchar('reviewed_by_id', { length: 255 }).references(
      () => users.id,
    ),
    reviewedAt: timestamp('reviewed_at'),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at')
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index('return_requests_requester_id_idx').on(table.requesterId),
    index('return_requests_status_idx').on(table.status),
  ],
);

export type ReturnRequest = typeof returnRequests.$inferSelect;
