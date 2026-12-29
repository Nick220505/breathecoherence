import { z } from 'zod';

import { getDayOfWeek } from '@/lib/calendar';

const appointmentHourSchema = z.int().min(7).max(16);

const scheduleSlotSchema = z.object({
  dayOfWeek: z.int().min(1).max(5),
  hour: appointmentHourSchema,
  isAvailable: z.boolean(),
});

export const updateScheduleSchema = z.object({
  slots: z.array(scheduleSlotSchema).length(50),
});

export type UpdateSchedule = z.infer<typeof updateScheduleSchema>;

export const updateScheduleBlocksSchema = z.object({
  blockDate: z.iso.date(),
  hours: z
    .array(appointmentHourSchema)
    .min(1)
    .max(10)
    .refine((hours) => new Set(hours).size === hours.length, {
      error: 'Hours must not be repeated',
    }),
  isBlocked: z.boolean(),
});

export type UpdateScheduleBlocks = z.infer<typeof updateScheduleBlocksSchema>;

export const readAppointmentNotificationsSchema = z.object({
  notificationIds: z.array(z.string().min(1)).min(1).max(20),
});

export type ReadAppointmentNotifications = z.infer<
  typeof readAppointmentNotificationsSchema
>;

export const createAppointmentSchema = z.object({
  therapistId: z.string().min(1),
  appointmentDate: z.iso.date(),
  hour: appointmentHourSchema,
});

export type CreateAppointment = z.infer<typeof createAppointmentSchema>;

export const appointmentWeekQuerySchema = z
  .object({ weekStart: z.iso.date() })
  .refine(({ weekStart }) => getDayOfWeek(weekStart) === 1, {
    path: ['weekStart'],
    error: 'The week starts on Monday',
  });

export type AppointmentWeekQuery = z.infer<typeof appointmentWeekQuerySchema>;

export const rescheduleAppointmentSchema = z.object({
  appointmentDate: z.iso.date(),
  hour: appointmentHourSchema,
});

export type RescheduleAppointment = z.infer<typeof rescheduleAppointmentSchema>;

export const customerAppointmentChangeSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('cancel'),
  }),
  rescheduleAppointmentSchema.extend({
    action: z.literal('reschedule'),
  }),
]);

export type CustomerAppointmentChange = z.infer<
  typeof customerAppointmentChangeSchema
>;
