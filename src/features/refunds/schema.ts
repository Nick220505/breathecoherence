import { sql } from 'drizzle-orm';
import {
  check,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  varchar,
} from 'drizzle-orm/pg-core';

import { orders } from '@/features/orders/schema';
import { payments } from '@/features/payments/schema';
import { returnRequests } from '@/features/returns/schema';

export const refundStatusEnum = pgEnum('refund_status', [
  'PENDING',
  'SUCCEEDED',
  'FAILED',
]);
export type RefundStatus = (typeof refundStatusEnum.enumValues)[number];

export const refunds = pgTable(
  'refunds',
  {
    id: varchar('id', { length: 255 })
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    orderId: varchar('order_id', { length: 255 })
      .notNull()
      .references(() => orders.id),
    returnRequestId: varchar('return_request_id', { length: 255 })
      .unique()
      .references(() => returnRequests.id),
    paymentId: varchar('payment_id', { length: 255 }).references(
      () => payments.id,
    ),
    amountCents: integer('amount_cents').notNull(),
    status: refundStatusEnum('status').notNull().default('PENDING'),
    attempt: integer('attempt').notNull().default(1),
    providerRefundId: varchar('provider_refund_id', { length: 255 }).unique(),
    failureReason: text('failure_reason'),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at')
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    check('refunds_amount_cents_positive', sql`${table.amountCents} > 0`),
    index('refunds_order_id_idx').on(table.orderId),
    index('refunds_payment_id_idx').on(table.paymentId),
    index('refunds_status_idx').on(table.status),
  ],
);

export type Refund = typeof refunds.$inferSelect;
