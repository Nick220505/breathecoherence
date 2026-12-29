import { sql } from 'drizzle-orm';
import {
  check,
  date,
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

import { ORDER_STATUSES } from './constants';

export const orderStatusEnum = pgEnum('order_status', ORDER_STATUSES);
export type OrderStatus = (typeof orderStatusEnum.enumValues)[number];

export const paymentMethodEnum = pgEnum('payment_method', [
  'CARD',
  'PAYPAL',
  'PHYSICAL',
]);
export type PaymentMethod = (typeof paymentMethodEnum.enumValues)[number];

export const essenceBaseEnum = pgEnum('essence_base', ['brandy', 'water']);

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
    paypalOrderId: varchar('paypal_order_id', { length: 255 }),
    totalCents: integer('total_cents').notNull(),
    stateTaxCents: integer('state_tax_cents'),
    countyTaxCents: integer('county_tax_cents'),
    taxCounty: text('tax_county'),
    customerName: text('customer_name'),
    customerEmail: text('customer_email'),
    shippingAddress: text('shipping_address'),
    shippingCity: text('shipping_city'),
    shippingState: text('shipping_state'),
    shippingZipCode: text('shipping_zip_code'),
    notes: text('notes'),
    reservedUntil: date('reserved_until'),
    paidWithoutStockAt: timestamp('paid_without_stock_at'),
    confirmationEmailSentAt: timestamp('confirmation_email_sent_at'),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at')
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    check('total_cents_non_negative', sql`${table.totalCents} >= 0`),
    index('orders_user_id_idx').on(table.userId),
    index('orders_created_at_id_idx').on(table.createdAt, table.id),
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
    base: essenceBaseEnum('base'),
    quantity: integer('quantity').notNull(),
    priceCents: integer('price_cents').notNull(),
    taxCents: integer('tax_cents'),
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
