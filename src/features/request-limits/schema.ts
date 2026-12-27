import {
  index,
  integer,
  pgTable,
  text,
  timestamp,
  varchar,
} from 'drizzle-orm/pg-core';

export const requestCounts = pgTable(
  'request_counts',
  {
    id: varchar('id', { length: 255 })
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    counter: text('counter').notNull().unique(),
    requestCount: integer('request_count').notNull(),
    periodStartedAt: timestamp('period_started_at').notNull(),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at')
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index('request_counts_period_started_at_idx').on(table.periodStartedAt),
  ],
);
