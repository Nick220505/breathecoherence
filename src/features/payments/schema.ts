import { sql } from 'drizzle-orm';
import {
  check,
  index,
  integer,
  pgEnum,
  pgTable,
  timestamp,
  varchar,
} from 'drizzle-orm/pg-core';

import { orders } from '@/features/orders/schema';

export const paymentProviderEnum = pgEnum('payment_provider', [
  'STRIPE',
  'PAYPAL',
]);
export type PaymentProvider = (typeof paymentProviderEnum.enumValues)[number];

export const payments = pgTable(
  'payments',
  {
    id: varchar('id', { length: 255 })
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    orderId: varchar('order_id', { length: 255 })
      .notNull()
      .references(() => orders.id),
    provider: paymentProviderEnum('provider').notNull(),
    providerPaymentId: varchar('provider_payment_id', { length: 255 })
      .notNull()
      .unique(),
    amountCents: integer('amount_cents').notNull(),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at')
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    check('payments_amount_cents_positive', sql`${table.amountCents} > 0`),
    index('payments_order_id_idx').on(table.orderId),
  ],
);

export type Payment = typeof payments.$inferSelect;
export type PaymentInsert = typeof payments.$inferInsert;
