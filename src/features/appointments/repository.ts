import 'server-only';

import {
  and,
  asc,
  count,
  desc,
  eq,
  gte,
  inArray,
  isNull,
  lte,
  ne,
  or,
  sql,
  sum,
} from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';

import { users } from '@/features/auth/schema';
import { db } from '@/lib/drizzle';

import { WORKING_DAYS } from './constants';
import {
  appointmentNotifications,
  therapeuticAppointments,
  therapistScheduleBlocks,
  therapistSchedules,
  type AppointmentNotificationEvent,
  type TherapeuticAppointment,
  type TherapeuticAppointmentInsert,
  type TherapistSchedule,
} from './schema';
import type {
  AppointmentEmailRecord,
  AppointmentReminderCandidate,
  AppointmentSlot,
  CustomerAppointment,
  DailyAppointmentDemand,
  TherapistAppointmentDetails,
} from './types';

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

const appointmentCustomer = alias(users, 'appointment_customer');
const appointmentTherapist = alias(users, 'appointment_therapist');

const getNotificationEntries = ({
  appointmentId,
  customerId,
  therapistId,
  event,
  appointmentDate,
  hour,
  previousAppointmentDate = null,
  previousHour = null,
}: {
  appointmentId: string;
  customerId: string;
  therapistId: string;
  event: AppointmentNotificationEvent;
  appointmentDate: string;
  hour: number;
  previousAppointmentDate?: string | null;
  previousHour?: number | null;
}) => [
  {
    appointmentId,
    recipientId: customerId,
    event,
    appointmentDate,
    hour,
    previousAppointmentDate,
    previousHour,
  },
  {
    appointmentId,
    recipientId: therapistId,
    event,
    appointmentDate,
    hour,
    previousAppointmentDate,
    previousHour,
  },
];

const selectEmailRecords = () =>
  db
    .select({
      id: therapeuticAppointments.id,
      appointmentDate: therapeuticAppointments.appointmentDate,
      hour: therapeuticAppointments.hour,
      priceCents: therapeuticAppointments.priceCents,
      customerName: appointmentCustomer.name,
      customerEmail: appointmentCustomer.email,
      customerLocale: appointmentCustomer.locale,
      therapistName: appointmentTherapist.name,
      therapistEmail: appointmentTherapist.email,
      therapistLocale: appointmentTherapist.locale,
    })
    .from(therapeuticAppointments)
    .innerJoin(
      appointmentCustomer,
      eq(therapeuticAppointments.customerId, appointmentCustomer.id),
    )
    .innerJoin(
      appointmentTherapist,
      eq(therapeuticAppointments.therapistId, appointmentTherapist.id),
    );

const isSlotOpen = async (
  transaction: Transaction,
  {
    therapistId,
    appointmentDate,
    dayOfWeek,
    hour,
  }: AppointmentSlot & { dayOfWeek: number },
): Promise<boolean> => {
  const [schedule] = await transaction
    .select({ isAvailable: therapistSchedules.isAvailable })
    .from(therapistSchedules)
    .innerJoin(
      users,
      and(
        eq(therapistSchedules.therapistId, users.id),
        eq(users.role, 'THERAPIST'),
      ),
    )
    .where(
      and(
        eq(therapistSchedules.therapistId, therapistId),
        eq(therapistSchedules.dayOfWeek, dayOfWeek),
        eq(therapistSchedules.hour, hour),
      ),
    )
    .for('share');

  if (!schedule?.isAvailable) return false;

  const blockCount = await transaction.$count(
    therapistScheduleBlocks,
    and(
      eq(therapistScheduleBlocks.therapistId, therapistId),
      eq(therapistScheduleBlocks.blockDate, appointmentDate),
      eq(therapistScheduleBlocks.hour, hour),
    ),
  );
  return blockCount === 0;
};

const isCustomer = async (
  transaction: Transaction,
  userId: string,
): Promise<boolean> => {
  const [customer] = await transaction
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.id, userId), eq(users.role, 'USER')))
    .for('share');
  return customer !== undefined;
};

export const appointmentRepository = {
  countBooked({
    startDate,
    endDate,
  }: {
    startDate: string;
    endDate?: string;
  }): Promise<number> {
    return db.$count(
      therapeuticAppointments,
      and(
        eq(therapeuticAppointments.status, 'BOOKED'),
        gte(therapeuticAppointments.appointmentDate, startDate),
        endDate
          ? lte(therapeuticAppointments.appointmentDate, endDate)
          : undefined,
      ),
    );
  },

  findDailyDemand({
    startDate,
    endDate,
  }: {
    startDate: string;
    endDate: string;
  }): Promise<DailyAppointmentDemand[]> {
    const appointmentDate = sql<string>`${therapeuticAppointments.appointmentDate}`;

    return db
      .select({
        date: appointmentDate,
        appointments: count(),
        revenueCents: sum(therapeuticAppointments.priceCents).mapWith(Number),
      })
      .from(therapeuticAppointments)
      .where(
        and(
          eq(therapeuticAppointments.status, 'BOOKED'),
          gte(therapeuticAppointments.appointmentDate, startDate),
          lte(therapeuticAppointments.appointmentDate, endDate),
        ),
      )
      .groupBy(appointmentDate)
      .orderBy(appointmentDate);
  },

  async findSchedule(therapistId: string): Promise<TherapistSchedule[]> {
    const schedules = await db
      .select()
      .from(therapistSchedules)
      .where(
        and(
          eq(therapistSchedules.therapistId, therapistId),
          inArray(therapistSchedules.dayOfWeek, WORKING_DAYS),
        ),
      )
      .orderBy(asc(therapistSchedules.dayOfWeek), asc(therapistSchedules.hour));
    return schedules;
  },

  async findBookedSlots({
    startDate,
    endDate,
  }: {
    startDate: string;
    endDate: string;
  }): Promise<AppointmentSlot[]> {
    const appointments = await db
      .select({
        therapistId: therapeuticAppointments.therapistId,
        appointmentDate: therapeuticAppointments.appointmentDate,
        hour: therapeuticAppointments.hour,
      })
      .from(therapeuticAppointments)
      .where(
        and(
          eq(therapeuticAppointments.status, 'BOOKED'),
          gte(therapeuticAppointments.appointmentDate, startDate),
          lte(therapeuticAppointments.appointmentDate, endDate),
        ),
      )
      .orderBy(
        asc(therapeuticAppointments.appointmentDate),
        asc(therapeuticAppointments.hour),
      );
    return appointments;
  },

  async findBlockedSlots({
    startDate,
    endDate,
  }: {
    startDate: string;
    endDate: string;
  }): Promise<AppointmentSlot[]> {
    const blockedSlots = await db
      .select({
        therapistId: therapistScheduleBlocks.therapistId,
        appointmentDate: therapistScheduleBlocks.blockDate,
        hour: therapistScheduleBlocks.hour,
      })
      .from(therapistScheduleBlocks)
      .where(
        and(
          gte(therapistScheduleBlocks.blockDate, startDate),
          lte(therapistScheduleBlocks.blockDate, endDate),
        ),
      )
      .orderBy(
        asc(therapistScheduleBlocks.blockDate),
        asc(therapistScheduleBlocks.hour),
      );
    return blockedSlots;
  },

  async findTherapistAppointmentsForWeek({
    therapistId,
    weekStart,
    weekEnd,
  }: {
    therapistId: string;
    weekStart: string;
    weekEnd: string;
  }): Promise<TherapistAppointmentDetails[]> {
    const appointments = await db
      .select({
        appointmentDate: therapeuticAppointments.appointmentDate,
        hour: therapeuticAppointments.hour,
        status: therapeuticAppointments.status,
        customerName: users.name,
        customerEmail: users.email,
      })
      .from(therapeuticAppointments)
      .innerJoin(users, eq(therapeuticAppointments.customerId, users.id))
      .where(
        and(
          eq(therapeuticAppointments.therapistId, therapistId),
          eq(therapeuticAppointments.status, 'BOOKED'),
          gte(therapeuticAppointments.appointmentDate, weekStart),
          lte(therapeuticAppointments.appointmentDate, weekEnd),
        ),
      )
      .orderBy(
        asc(therapeuticAppointments.appointmentDate),
        asc(therapeuticAppointments.hour),
      );
    return appointments;
  },

  async findUpcomingForCustomer({
    customerId,
    fromDate,
  }: {
    customerId: string;
    fromDate: string;
  }): Promise<CustomerAppointment[]> {
    const appointments = await db
      .select({
        id: therapeuticAppointments.id,
        therapistId: therapeuticAppointments.therapistId,
        appointmentDate: therapeuticAppointments.appointmentDate,
        hour: therapeuticAppointments.hour,
        status: therapeuticAppointments.status,
        therapistName: appointmentTherapist.name,
      })
      .from(therapeuticAppointments)
      .innerJoin(
        appointmentTherapist,
        eq(therapeuticAppointments.therapistId, appointmentTherapist.id),
      )
      .where(
        and(
          eq(therapeuticAppointments.customerId, customerId),
          eq(therapeuticAppointments.status, 'BOOKED'),
          gte(therapeuticAppointments.appointmentDate, fromDate),
        ),
      )
      .orderBy(
        asc(therapeuticAppointments.appointmentDate),
        asc(therapeuticAppointments.hour),
      );
    return appointments;
  },

  async findAppointmentsForReminder({
    appointmentDate,
    customerId,
  }: {
    appointmentDate: string;
    customerId: string;
  }): Promise<AppointmentReminderCandidate[]> {
    const appointments = await db
      .select({
        id: therapeuticAppointments.id,
        customerId: therapeuticAppointments.customerId,
        appointmentDate: therapeuticAppointments.appointmentDate,
        hour: therapeuticAppointments.hour,
      })
      .from(therapeuticAppointments)
      .where(
        and(
          eq(therapeuticAppointments.status, 'BOOKED'),
          eq(therapeuticAppointments.appointmentDate, appointmentDate),
          eq(therapeuticAppointments.customerId, customerId),
          isNull(therapeuticAppointments.reminderSentAt),
        ),
      )
      .orderBy(
        asc(therapeuticAppointments.appointmentDate),
        asc(therapeuticAppointments.hour),
      );
    return appointments;
  },

  async findEmailRecord(
    appointmentId: string,
  ): Promise<AppointmentEmailRecord | undefined> {
    const [appointment] = await selectEmailRecords().where(
      eq(therapeuticAppointments.id, appointmentId),
    );
    return appointment;
  },

  async findPendingReminderEmails({
    startDate,
    endDate,
  }: {
    startDate: string;
    endDate: string;
  }): Promise<AppointmentEmailRecord[]> {
    const appointments = await selectEmailRecords()
      .where(
        and(
          eq(therapeuticAppointments.status, 'BOOKED'),
          gte(therapeuticAppointments.appointmentDate, startDate),
          lte(therapeuticAppointments.appointmentDate, endDate),
          isNull(therapeuticAppointments.reminderEmailSentAt),
        ),
      )
      .orderBy(
        asc(therapeuticAppointments.appointmentDate),
        asc(therapeuticAppointments.hour),
      );
    return appointments;
  },

  async createReminderNotification({
    appointmentId,
    appointmentDate,
  }: {
    appointmentId: string;
    appointmentDate: string;
  }): Promise<boolean> {
    const notificationCreated = await db.transaction(async (transaction) => {
      const [appointment] = await transaction
        .update(therapeuticAppointments)
        .set({ reminderSentAt: new Date() })
        .where(
          and(
            eq(therapeuticAppointments.id, appointmentId),
            eq(therapeuticAppointments.status, 'BOOKED'),
            eq(therapeuticAppointments.appointmentDate, appointmentDate),
            isNull(therapeuticAppointments.reminderSentAt),
          ),
        )
        .returning();

      if (!appointment) return false;

      await transaction.insert(appointmentNotifications).values(
        getNotificationEntries({
          appointmentId: appointment.id,
          customerId: appointment.customerId,
          therapistId: appointment.therapistId,
          event: 'REMINDER',
          appointmentDate: appointment.appointmentDate,
          hour: appointment.hour,
        }),
      );

      return true;
    });
    return notificationCreated;
  },

  async findBookingForCustomer({
    appointmentId,
    customerId,
  }: {
    appointmentId: string;
    customerId: string;
  }): Promise<TherapeuticAppointment | undefined> {
    const [appointment] = await db
      .select()
      .from(therapeuticAppointments)
      .where(
        and(
          eq(therapeuticAppointments.id, appointmentId),
          eq(therapeuticAppointments.customerId, customerId),
          eq(therapeuticAppointments.status, 'BOOKED'),
        ),
      );
    return appointment;
  },

  async findNotificationsForUser(recipientId: string) {
    const notifications = await db
      .select({
        id: appointmentNotifications.id,
        event: appointmentNotifications.event,
        appointmentDate: appointmentNotifications.appointmentDate,
        hour: appointmentNotifications.hour,
        previousAppointmentDate:
          appointmentNotifications.previousAppointmentDate,
        previousHour: appointmentNotifications.previousHour,
        readAt: appointmentNotifications.readAt,
        createdAt: appointmentNotifications.createdAt,
        recipientId: appointmentNotifications.recipientId,
        status: therapeuticAppointments.status,
        priceCents: therapeuticAppointments.priceCents,
        customerId: therapeuticAppointments.customerId,
        therapistId: therapeuticAppointments.therapistId,
        customerName: appointmentCustomer.name,
        therapistName: appointmentTherapist.name,
      })
      .from(appointmentNotifications)
      .innerJoin(
        therapeuticAppointments,
        eq(appointmentNotifications.appointmentId, therapeuticAppointments.id),
      )
      .innerJoin(
        appointmentCustomer,
        eq(therapeuticAppointments.customerId, appointmentCustomer.id),
      )
      .innerJoin(
        appointmentTherapist,
        eq(therapeuticAppointments.therapistId, appointmentTherapist.id),
      )
      .where(
        and(
          eq(appointmentNotifications.recipientId, recipientId),
          or(
            ne(appointmentNotifications.event, 'REMINDER'),
            eq(therapeuticAppointments.status, 'BOOKED'),
          ),
        ),
      )
      .orderBy(desc(appointmentNotifications.createdAt))
      .limit(20);
    return notifications;
  },

  async createBooking({
    therapistId,
    customerId,
    appointmentDate,
    dayOfWeek,
    hour,
    priceCents,
  }: Pick<
    TherapeuticAppointmentInsert,
    'therapistId' | 'customerId' | 'appointmentDate' | 'hour' | 'priceCents'
  > & { dayOfWeek: number }): Promise<TherapeuticAppointment | undefined> {
    const appointment = await db.transaction(async (transaction) => {
      const slotIsOpen = await isSlotOpen(transaction, {
        therapistId,
        appointmentDate,
        dayOfWeek,
        hour,
      });
      if (!slotIsOpen) return undefined;

      const canBook = await isCustomer(transaction, customerId);
      if (!canBook) return undefined;

      const [createdAppointment] = await transaction
        .insert(therapeuticAppointments)
        .values({ therapistId, customerId, appointmentDate, hour, priceCents })
        .onConflictDoNothing()
        .returning();
      if (createdAppointment) {
        await transaction.insert(appointmentNotifications).values(
          getNotificationEntries({
            appointmentId: createdAppointment.id,
            customerId,
            therapistId,
            event: 'BOOKED',
            appointmentDate,
            hour,
          }),
        );
      }
      return createdAppointment;
    });
    return appointment;
  },

  async updateNotificationsAsRead({
    recipientId,
    notificationIds,
  }: {
    recipientId: string;
    notificationIds: string[];
  }): Promise<void> {
    await db
      .update(appointmentNotifications)
      .set({ readAt: new Date() })
      .where(
        and(
          eq(appointmentNotifications.recipientId, recipientId),
          inArray(appointmentNotifications.id, notificationIds),
          isNull(appointmentNotifications.readAt),
        ),
      );
  },

  async claimReminderEmail(appointmentId: string): Promise<boolean> {
    const claimedAppointments = await db
      .update(therapeuticAppointments)
      .set({ reminderEmailSentAt: new Date() })
      .where(
        and(
          eq(therapeuticAppointments.id, appointmentId),
          eq(therapeuticAppointments.status, 'BOOKED'),
          isNull(therapeuticAppointments.reminderEmailSentAt),
        ),
      )
      .returning();
    return claimedAppointments.length > 0;
  },

  async releaseReminderEmail(appointmentId: string): Promise<void> {
    await db
      .update(therapeuticAppointments)
      .set({ reminderEmailSentAt: null })
      .where(eq(therapeuticAppointments.id, appointmentId));
  },

  async cancelBooking({
    appointmentId,
    customerId,
  }: {
    appointmentId: string;
    customerId: string;
  }): Promise<TherapeuticAppointment | undefined> {
    const appointment = await db.transaction(async (transaction) => {
      const [currentAppointment] = await transaction
        .select()
        .from(therapeuticAppointments)
        .where(
          and(
            eq(therapeuticAppointments.id, appointmentId),
            eq(therapeuticAppointments.customerId, customerId),
            eq(therapeuticAppointments.status, 'BOOKED'),
          ),
        )
        .for('update');

      if (!currentAppointment) return undefined;

      const [cancelledAppointment] = await transaction
        .update(therapeuticAppointments)
        .set({ status: 'CANCELLED' })
        .where(eq(therapeuticAppointments.id, appointmentId))
        .returning();

      if (!cancelledAppointment) return undefined;

      await transaction.insert(appointmentNotifications).values(
        getNotificationEntries({
          appointmentId: cancelledAppointment.id,
          customerId,
          therapistId: cancelledAppointment.therapistId,
          event: 'CANCELLED',
          appointmentDate: cancelledAppointment.appointmentDate,
          hour: cancelledAppointment.hour,
        }),
      );

      return cancelledAppointment;
    });
    return appointment;
  },

  async rescheduleBooking({
    appointmentId,
    customerId,
    appointmentDate,
    dayOfWeek,
    hour,
  }: {
    appointmentId: string;
    customerId: string;
    appointmentDate: string;
    dayOfWeek: number;
    hour: number;
  }): Promise<
    | {
        appointment: TherapeuticAppointment;
        previousAppointmentDate: string;
        previousHour: number;
      }
    | undefined
  > {
    const result = await db.transaction(async (transaction) => {
      const [currentAppointment] = await transaction
        .select()
        .from(therapeuticAppointments)
        .where(
          and(
            eq(therapeuticAppointments.id, appointmentId),
            eq(therapeuticAppointments.customerId, customerId),
            eq(therapeuticAppointments.status, 'BOOKED'),
          ),
        )
        .for('update');

      if (!currentAppointment) return undefined;

      const slotIsOpen = await isSlotOpen(transaction, {
        therapistId: currentAppointment.therapistId,
        appointmentDate,
        dayOfWeek,
        hour,
      });
      if (!slotIsOpen) return undefined;

      const [newAppointment] = await transaction
        .insert(therapeuticAppointments)
        .values({
          therapistId: currentAppointment.therapistId,
          customerId,
          appointmentDate,
          hour,
          priceCents: currentAppointment.priceCents,
        })
        .onConflictDoNothing()
        .returning();

      if (!newAppointment) return undefined;

      await transaction
        .update(therapeuticAppointments)
        .set({ status: 'CANCELLED' })
        .where(eq(therapeuticAppointments.id, currentAppointment.id));

      await transaction.insert(appointmentNotifications).values(
        getNotificationEntries({
          appointmentId: newAppointment.id,
          customerId,
          therapistId: currentAppointment.therapistId,
          event: 'RESCHEDULED',
          appointmentDate,
          hour,
          previousAppointmentDate: currentAppointment.appointmentDate,
          previousHour: currentAppointment.hour,
        }),
      );

      return {
        appointment: newAppointment,
        previousAppointmentDate: currentAppointment.appointmentDate,
        previousHour: currentAppointment.hour,
      };
    });
    return result;
  },

  async findPublicSchedules(): Promise<
    Array<{
      therapistId: string;
      therapistName: string;
      dayOfWeek: number;
      hour: number;
      isAvailable: boolean;
    }>
  > {
    const schedules = await db
      .select({
        therapistId: users.id,
        therapistName: users.name,
        dayOfWeek: therapistSchedules.dayOfWeek,
        hour: therapistSchedules.hour,
        isAvailable: therapistSchedules.isAvailable,
      })
      .from(users)
      .innerJoin(
        therapistSchedules,
        eq(therapistSchedules.therapistId, users.id),
      )
      .where(
        and(
          eq(users.role, 'THERAPIST'),
          inArray(therapistSchedules.dayOfWeek, WORKING_DAYS),
        ),
      )
      .orderBy(
        asc(users.name),
        asc(therapistSchedules.dayOfWeek),
        asc(therapistSchedules.hour),
      );
    return schedules;
  },

  async createScheduleBlocks({
    therapistId,
    blockDate,
    dayOfWeek,
    hours,
  }: {
    therapistId: string;
    blockDate: string;
    dayOfWeek: number;
    hours: number[];
  }): Promise<boolean> {
    const blocksCreated = await db.transaction(async (transaction) => {
      const lockedSlots = await transaction
        .select({ id: therapistSchedules.id })
        .from(therapistSchedules)
        .where(
          and(
            eq(therapistSchedules.therapistId, therapistId),
            eq(therapistSchedules.dayOfWeek, dayOfWeek),
            inArray(therapistSchedules.hour, hours),
          ),
        )
        .orderBy(asc(therapistSchedules.hour))
        .for('update');
      if (lockedSlots.length < hours.length) return false;

      const bookedAppointmentCount = await transaction.$count(
        therapeuticAppointments,
        and(
          eq(therapeuticAppointments.therapistId, therapistId),
          eq(therapeuticAppointments.status, 'BOOKED'),
          eq(therapeuticAppointments.appointmentDate, blockDate),
          inArray(therapeuticAppointments.hour, hours),
        ),
      );
      if (bookedAppointmentCount > 0) return false;

      await transaction
        .insert(therapistScheduleBlocks)
        .values(hours.map((hour) => ({ therapistId, blockDate, hour })))
        .onConflictDoNothing();

      return true;
    });
    return blocksCreated;
  },

  async replaceSchedule(
    therapistId: string,
    slots: Array<{
      dayOfWeek: number;
      hour: number;
      isAvailable: boolean;
    }>,
  ): Promise<TherapistSchedule[]> {
    const schedules = await db.transaction(async (transaction) => {
      await transaction
        .delete(therapistSchedules)
        .where(eq(therapistSchedules.therapistId, therapistId));

      if (slots.length === 0) return [];

      const insertedSchedules = await transaction
        .insert(therapistSchedules)
        .values(
          slots.map((slot) => ({
            therapistId,
            ...slot,
          })),
        )
        .returning();

      return insertedSchedules;
    });

    return schedules.sort(
      (first, second) =>
        first.dayOfWeek - second.dayOfWeek || first.hour - second.hour,
    );
  },

  async deleteScheduleBlocks({
    therapistId,
    blockDate,
    hours,
  }: {
    therapistId: string;
    blockDate: string;
    hours: number[];
  }): Promise<void> {
    await db
      .delete(therapistScheduleBlocks)
      .where(
        and(
          eq(therapistScheduleBlocks.therapistId, therapistId),
          eq(therapistScheduleBlocks.blockDate, blockDate),
          inArray(therapistScheduleBlocks.hour, hours),
        ),
      );
  },
};
