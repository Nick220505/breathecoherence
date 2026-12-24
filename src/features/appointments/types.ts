import type {
  AppointmentNotificationRecord,
  TherapeuticAppointment,
  TherapistSchedule,
} from './schema';

export type ScheduleSlot = Pick<
  TherapistSchedule,
  'dayOfWeek' | 'hour' | 'isAvailable'
>;

export interface PublicTherapistSchedule {
  therapistId: string;
  therapistName: string;
  slots: ScheduleSlot[];
}

export interface AppointmentSlot {
  therapistId: string;
  appointmentDate: string;
  hour: number;
}

export interface ScheduledAppointmentSlot extends AppointmentSlot {
  status: 'AVAILABLE' | 'BOOKED' | 'BLOCKED';
}

export interface AvailableAppointmentSlot extends AppointmentSlot {
  therapistName: string;
}

export type AppointmentBookingConfirmation = Pick<
  TherapeuticAppointment,
  'appointmentDate' | 'hour' | 'priceCents' | 'status'
>;

export type TherapistAppointmentDetails = Pick<
  TherapeuticAppointment,
  'appointmentDate' | 'hour' | 'status'
> & {
  customerName: string;
  customerEmail: string;
};

export type CustomerAppointment = Pick<
  TherapeuticAppointment,
  'id' | 'therapistId' | 'appointmentDate' | 'hour' | 'status'
> & {
  therapistName: string;
};

export type AppointmentReminderCandidate = Pick<
  TherapeuticAppointment,
  'id' | 'customerId' | 'appointmentDate' | 'hour'
>;

export type AppointmentNotification = Pick<
  AppointmentNotificationRecord,
  | 'id'
  | 'event'
  | 'appointmentDate'
  | 'hour'
  | 'previousAppointmentDate'
  | 'previousHour'
> & {
  type: 'APPOINTMENT';
  counterpartyName: string;
  priceCents: number | null;
  isUnread: boolean;
  createdAt: string;
};

export type ManageAppointmentResult =
  | {
      action: 'CANCELLED';
      appointmentId: string;
      appointmentDate: string;
      hour: number;
      status: 'CANCELLED';
    }
  | {
      action: 'RESCHEDULED';
      appointmentId: string;
      appointmentDate: string;
      hour: number;
      status: 'BOOKED';
      previousAppointmentDate: string;
      previousHour: number;
    };

export interface DailyAppointmentDemand {
  date: string;
  appointments: number;
  revenueCents: number;
}
