import { z } from 'zod';

const scheduleSlotSchema = z.object({
  dayOfWeek: z.int().min(1).max(6),
  hour: z.int().min(7).max(16),
  isAvailable: z.boolean(),
});

export const updateScheduleSchema = z.object({
  slots: z.array(scheduleSlotSchema).length(60),
});

export type UpdateSchedule = z.infer<typeof updateScheduleSchema>;
