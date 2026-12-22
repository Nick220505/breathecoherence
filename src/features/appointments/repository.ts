import 'server-only';

import {
  and,
  asc,
  count,
  desc,
  eq,
  gte,
  isNull,
  lte,
  sql,
  sum,
} from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';

import { users } from '@/features/auth/schema';
import { db } from '@/lib/drizzle';

import {
  appointmentNotifications,
  therapeuticAppointments,
  therapistSchedules,
  type AppointmentNotificationEvent,
  type TherapeuticAppointment,
  type TherapeuticAppointmentInsert,
  type TherapistSchedule,
} from './schema';
import type {
  AppointmentReminderCandidate,
  CustomerAppointment,
  DailyAppointmentDemand,
  TherapistAppointmentDetails,
} from './types';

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

export const appointmentRepository = {
  countBooked(): Promise<number> {
    return db.$count(
      therapeuticAppointments,
      eq(therapeuticAppointments.status, 'BOOKED'),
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
      .where(eq(therapistSchedules.therapistId, therapistId))
      .orderBy(asc(therapistSchedules.dayOfWeek), asc(therapistSchedules.hour));
    return schedules;
  },

  async findBookedSlotsForWeek({
    weekStart,
    weekEnd,
  }: {
    weekStart: string;
    weekEnd: string;
  }): Promise<
    Array<{
      therapistId: string;
      appointmentDate: string;
      hour: number;
    }>
  > {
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
      .where(eq(appointmentNotifications.recipientId, recipientId))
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
      const [schedule] = await transaction
        .select()
        .from(therapistSchedules)
        .where(
          and(
            eq(therapistSchedules.therapistId, therapistId),
            eq(therapistSchedules.dayOfWeek, dayOfWeek),
            eq(therapistSchedules.hour, hour),
          ),
        )
        .for('share');

      if (!schedule?.isAvailable) return undefined;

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

      const [schedule] = await transaction
        .select()
        .from(therapistSchedules)
        .where(
          and(
            eq(therapistSchedules.therapistId, currentAppointment.therapistId),
            eq(therapistSchedules.dayOfWeek, dayOfWeek),
            eq(therapistSchedules.hour, hour),
          ),
        )
        .for('share');

      if (!schedule?.isAvailable) return undefined;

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
      .leftJoin(
        therapistSchedules,
        eq(therapistSchedules.therapistId, users.id),
      )
      .where(eq(users.role, 'THERAPIST'))
      .orderBy(
        asc(users.name),
        asc(therapistSchedules.dayOfWeek),
        asc(therapistSchedules.hour),
      );
    return schedules.flatMap((schedule) => {
      if (
        schedule.dayOfWeek === null ||
        schedule.hour === null ||
        schedule.isAvailable === null
      ) {
        return [];
      }

      return [
        {
          therapistId: schedule.therapistId,
          therapistName: schedule.therapistName,
          dayOfWeek: schedule.dayOfWeek,
          hour: schedule.hour,
          isAvailable: schedule.isAvailable,
        },
      ];
    });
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
};
