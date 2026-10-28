import 'server-only';

import { asc, eq } from 'drizzle-orm';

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
