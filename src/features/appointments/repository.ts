import 'server-only';

import { asc, eq } from 'drizzle-orm';

import { users } from '@/features/auth/schema';
import { db } from '@/lib/drizzle';

import { therapistSchedules, type TherapistSchedule } from './schema';

export const appointmentRepository = {
  async findSchedule(therapistId: string): Promise<TherapistSchedule[]> {
    const schedules = await db
      .select()
      .from(therapistSchedules)
      .where(eq(therapistSchedules.therapistId, therapistId))
      .orderBy(asc(therapistSchedules.dayOfWeek), asc(therapistSchedules.hour));
    return schedules;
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
