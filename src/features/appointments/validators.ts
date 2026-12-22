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

export const createAppointmentSchema = z.object({
  therapistId: z.string().min(1),
  appointmentDate: z.iso.date(),
  hour: z.int().min(7).max(16),
});

export type CreateAppointment = z.infer<typeof createAppointmentSchema>;

export const appointmentWeekQuerySchema = z.object({
  weekStart: z.iso.date(),
});

export type AppointmentWeekQuery = z.infer<typeof appointmentWeekQuerySchema>;

export const rescheduleAppointmentSchema = z.object({
  appointmentDate: z.iso.date(),
  hour: z.int().min(7).max(16),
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
