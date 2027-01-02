import { index, pgEnum, pgTable, text, timestamp } from 'drizzle-orm/pg-core';

import { users } from '@/features/auth/schema';

export const activityActionEnum = pgEnum('activity_action', [
  'ORDER_STATUS_CHANGED',
  'RETURN_REVIEWED',
  'REFUND_RETRIED',
  'REFUND_MARKED_AS_REFUNDED',
  'PRODUCT_CREATED',
  'PRODUCT_PRICE_CHANGED',
  'PRODUCT_STOCK_CHANGED',
  'PRODUCT_DELETED',
  'USER_ROLE_CHANGED',
  'USER_DELETED',
  'USER_SUSPENDED',
  'USER_REACTIVATED',
  'USER_EMAIL_CHANGED',
]);

export const activityLogs = pgTable(
  'activity_logs',
  {
    id: text('id')
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    action: activityActionEnum('action').notNull(),
    staffId: text('staff_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    staffName: text('staff_name').notNull(),
    entityId: text('entity_id').notNull(),
    entityName: text('entity_name'),
    previousValue: text('previous_value'),
    newValue: text('new_value'),
    createdAt: timestamp('created_at').notNull().defaultNow(),
  },
  (table) => [
    index('activity_logs_created_at_idx').on(table.createdAt),
    index('activity_logs_staff_id_idx').on(table.staffId),
  ],
);

export type ActivityLog = typeof activityLogs.$inferSelect;
