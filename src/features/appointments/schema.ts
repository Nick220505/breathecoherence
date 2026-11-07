import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

import { users } from '@/features/auth/schema';

export const therapistSchedules = pgTable(
  'therapist_schedules',
  {
    id: text('id')
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    therapistId: text('therapist_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    dayOfWeek: integer('day_of_week').notNull(),
    hour: integer('hour').notNull(),
    isAvailable: boolean('is_available').notNull().default(false),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at')
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    uniqueIndex('therapist_schedules_therapist_day_hour_idx').on(
      table.therapistId,
      table.dayOfWeek,
      table.hour,
    ),
  ],
);

export type TherapistSchedule = typeof therapistSchedules.$inferSelect;
export type TherapistScheduleInsert = typeof therapistSchedules.$inferInsert;

export const therapistSchedulesRelations = relations(
  therapistSchedules,
  ({ one }) => ({
    therapist: one(users, {
      fields: [therapistSchedules.therapistId],
      references: [users.id],
    }),
  }),
);
