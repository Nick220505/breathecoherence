import type { TherapeuticAppointment, TherapistSchedule } from './schema';

export type ScheduleSlot = Pick<
  TherapistSchedule,
  'dayOfWeek' | 'hour' | 'isAvailable'
>;

export interface PublicTherapistSchedule {
  therapistId: string;
  therapistName: string;
  slots: ScheduleSlot[];
}

export interface BookedAppointmentSlot {
  therapistId: string;
  appointmentDate: string;
  hour: number;
}

export type AppointmentBookingConfirmation = Pick<
  TherapeuticAppointment,
  'appointmentDate' | 'hour' | 'status'
>;
