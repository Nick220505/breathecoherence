import { sql } from 'drizzle-orm';
import {
  check,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from 'drizzle-orm/pg-core';

import { users } from '@/features/auth/schema';
import { orderItems, orders } from '@/features/orders/schema';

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
