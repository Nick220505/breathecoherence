import 'server-only';

import { and, asc, eq, gte, lte } from 'drizzle-orm';

import { users } from '@/features/auth/schema';
import { db } from '@/lib/drizzle';

import {
  therapeuticAppointments,
  therapistSchedules,
  type TherapeuticAppointment,
  type TherapeuticAppointmentInsert,
  type TherapistSchedule,
} from './schema';
import type { TherapistAppointmentDetails } from './types';

export const appointmentRepository = {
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

  async createBooking({
    therapistId,
    customerId,
    appointmentDate,
    dayOfWeek,
    hour,
  }: Pick<
    TherapeuticAppointmentInsert,
    'therapistId' | 'customerId' | 'appointmentDate' | 'hour'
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
        .values({ therapistId, customerId, appointmentDate, hour })
        .onConflictDoNothing()
        .returning();
      return createdAppointment;
    });
    return appointment;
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
