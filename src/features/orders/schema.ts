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
  uniqueIndex,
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

export const returnRequestStatusEnum = pgEnum('return_request_status', [
  'REQUESTED',
  'APPROVED',
  'REJECTED',
]);
export type ReturnRequestStatus =
  (typeof returnRequestStatusEnum.enumValues)[number];

export const returnRequestTypeEnum = pgEnum('return_request_type', [
  'RETURN',
  'EXCHANGE',
]);
export type ReturnRequestType =
  (typeof returnRequestTypeEnum.enumValues)[number];

export const returnRequests = pgTable(
  'return_requests',
  {
    id: varchar('id', { length: 255 })
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    latestForOrderId: varchar('order_id', { length: 255 })
      .unique()
      .references(() => orders.id),
    supersededForOrderId: varchar('superseded_order_id', {
      length: 255,
    }).references(() => orders.id),
    requesterId: varchar('requester_id', { length: 255 })
      .notNull()
      .references(() => users.id),
    type: returnRequestTypeEnum('type').notNull().default('RETURN'),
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
    check(
      'return_requests_one_order',
      sql`num_nonnulls(${table.latestForOrderId}, ${table.supersededForOrderId}) = 1`,
    ),
    index('return_requests_superseded_order_id_idx').on(
      table.supersededForOrderId,
    ),
    index('return_requests_requester_id_idx').on(table.requesterId),
    index('return_requests_status_idx').on(table.status),
  ],
);

export type ReturnRequest = typeof returnRequests.$inferSelect;

export const returnRequestItems = pgTable(
  'return_request_items',
  {
    id: varchar('id', { length: 255 })
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    returnRequestId: varchar('return_request_id', { length: 255 })
      .notNull()
      .references(() => returnRequests.id),
    orderItemId: varchar('order_item_id', { length: 255 })
      .notNull()
      .references(() => orderItems.id),
    quantity: integer('quantity').notNull(),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at')
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    check('return_request_items_quantity_positive', sql`${table.quantity} > 0`),
    uniqueIndex('return_request_items_request_item_idx').on(
      table.returnRequestId,
      table.orderItemId,
    ),
    index('return_request_items_order_item_id_idx').on(table.orderItemId),
  ],
);
