import type { Locale } from 'next-intl';

import type {
  AppointmentNotificationRecord,
  TherapeuticAppointment,
  TherapeuticAppointmentInsert,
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

export type AppointmentEmailRecord = Pick<
  TherapeuticAppointment,
  'id' | 'appointmentDate' | 'hour' | 'priceCents'
> & {
  customerName: string;
  customerEmail: string;
  customerLocale: Locale | null;
  therapistName: string;
  therapistEmail: string;
  therapistLocale: Locale | null;
};

export type AppointmentEmailData = Pick<
  TherapeuticAppointment,
  'appointmentDate' | 'hour' | 'priceCents'
> & {
  recipientName: string;
  counterpartyName: string;
  previousAppointmentDate: string | null;
  previousHour: number | null;
  locale: Locale;
} & (
    | {
        audience: 'customer';
        kind:
          | 'booked'
          | 'cancelled'
          | 'rescheduled'
          | 'reminderToday'
          | 'reminderTomorrow';
      }
    | { audience: 'therapist'; kind: 'booked' | 'cancelled' | 'rescheduled' }
  );

export interface AppointmentReminderRunResult {
  remindersSent: number;
  remindersFailed: number;
}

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

export interface BookingInput extends Pick<
  TherapeuticAppointmentInsert,
  'therapistId' | 'customerId' | 'appointmentDate' | 'hour' | 'priceCents'
> {
  dayOfWeek: number;
  currentDate: string;
  currentHour: number;
}

export interface BookedAppointmentCounts {
  upcoming: number;
  currentMonth: number;
}

export interface DailyAppointmentDemand {
  date: string;
  appointments: number;
  revenueCents: number;
}
