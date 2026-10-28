import type { TherapistSchedule } from './schema';

export type ScheduleSlot = Pick<
  TherapistSchedule,
  'dayOfWeek' | 'hour' | 'isAvailable'
>;

export interface PublicTherapistSchedule {
  therapistId: string;
  therapistName: string;
  slots: ScheduleSlot[];
}
