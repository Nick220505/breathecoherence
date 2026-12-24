import { relations, sql } from 'drizzle-orm';
import {
  boolean,
  check,
  date,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

import { users } from '@/features/auth/schema';

import { APPOINTMENT_PRICE_CENTS } from './constants';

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

export const therapistScheduleBlocks = pgTable(
  'therapist_schedule_blocks',
  {
    id: text('id')
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    therapistId: text('therapist_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    blockDate: date('block_date', { mode: 'string' }).notNull(),
    hour: integer('hour').notNull(),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at')
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    uniqueIndex('therapist_schedule_blocks_therapist_date_hour_idx').on(
      table.therapistId,
      table.blockDate,
      table.hour,
    ),
  ],
);

export type TherapistScheduleBlock =
  typeof therapistScheduleBlocks.$inferSelect;

export const therapeuticAppointmentStatusEnum = pgEnum(
  'therapeutic_appointment_status',
  ['BOOKED', 'CANCELLED'],
);

export const therapeuticAppointments = pgTable(
  'therapeutic_appointments',
  {
    id: text('id')
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    therapistId: text('therapist_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    customerId: text('customer_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    appointmentDate: date('appointment_date', { mode: 'string' }).notNull(),
    hour: integer('hour').notNull(),
    priceCents: integer('price_cents')
      .notNull()
      .default(APPOINTMENT_PRICE_CENTS),
    status: therapeuticAppointmentStatusEnum('status')
      .notNull()
      .default('BOOKED'),
    reminderSentAt: timestamp('reminder_sent_at'),
    reminderEmailSentAt: timestamp('reminder_email_sent_at'),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at')
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index('therapeutic_appointments_customer_status_date_idx').on(
      table.customerId,
      table.status,
      table.appointmentDate,
    ),
    index('therapeutic_appointments_status_date_reminder_idx').on(
      table.status,
      table.appointmentDate,
      table.reminderSentAt,
    ),
    check(
      'therapeutic_appointments_price_cents_non_negative',
      sql`${table.priceCents} >= 0`,
    ),
    uniqueIndex('therapeutic_appointments_active_slot_idx')
      .on(table.therapistId, table.appointmentDate, table.hour)
      .where(sql`${table.status} = 'BOOKED'`),
  ],
);

export type TherapeuticAppointment =
  typeof therapeuticAppointments.$inferSelect;
export type TherapeuticAppointmentInsert =
  typeof therapeuticAppointments.$inferInsert;

export const appointmentNotificationEventEnum = pgEnum(
  'appointment_notification_event',
  ['BOOKED', 'CANCELLED', 'RESCHEDULED', 'REMINDER'],
);
export type AppointmentNotificationEvent =
  (typeof appointmentNotificationEventEnum.enumValues)[number];

export const appointmentNotifications = pgTable(
  'appointment_notifications',
  {
    id: text('id')
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    appointmentId: text('appointment_id')
      .notNull()
      .references(() => therapeuticAppointments.id, { onDelete: 'cascade' }),
    recipientId: text('recipient_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    event: appointmentNotificationEventEnum('event').notNull(),
    appointmentDate: date('appointment_date', { mode: 'string' }).notNull(),
    hour: integer('hour').notNull(),
    previousAppointmentDate: date('previous_appointment_date', {
      mode: 'string',
    }),
    previousHour: integer('previous_hour'),
    readAt: timestamp('read_at'),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at')
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index('appointment_notifications_recipient_created_idx').on(
      table.recipientId,
      table.createdAt,
    ),
  ],
);

export type AppointmentNotificationRecord =
  typeof appointmentNotifications.$inferSelect;

export const therapistSchedulesRelations = relations(
  therapistSchedules,
  ({ one }) => ({
    therapist: one(users, {
      fields: [therapistSchedules.therapistId],
      references: [users.id],
    }),
  }),
);
