import 'server-only';

import { APPOINTMENT_PRICE_CENTS } from './constants';
import {
  addCalendarDays,
  getCurrentDateInFlorida,
  getCurrentWeekStart,
  getDayOfWeek,
  isFutureAppointment,
} from './dates';
import {
  AppointmentNotFoundError,
  AppointmentSlotUnavailableError,
} from './errors';
import { appointmentRepository } from './repository';
import type {
  AppointmentBookingConfirmation,
  AppointmentNotification,
  AvailableAppointmentSlot,
  BookedAppointmentSlot,
  CustomerAppointment,
  DailyAppointmentDemand,
  ManageAppointmentResult,
  PublicTherapistSchedule,
  ScheduleSlot,
  TherapistAppointmentDetails,
} from './types';
import type {
  CreateAppointment,
  CustomerAppointmentChange,
  UpdateSchedule,
} from './validators';

export const appointmentService = {
  async getBookedCount(): Promise<number> {
    const appointmentCount = await appointmentRepository.countBooked();
    return appointmentCount;
  },

  async getDailyDemand(
    startDate: string,
    endDate: string,
  ): Promise<DailyAppointmentDemand[]> {
    const demand = await appointmentRepository.findDailyDemand({
      startDate,
      endDate,
    });
    return demand;
  },

  async getSchedule(therapistId: string): Promise<ScheduleSlot[]> {
    const schedules = await appointmentRepository.findSchedule(therapistId);
    return schedules.map(({ dayOfWeek, hour, isAvailable }) => ({
      dayOfWeek,
      hour,
      isAvailable,
    }));
  },

  async getPublicSchedules(): Promise<PublicTherapistSchedule[]> {
    const schedules = await appointmentRepository.findPublicSchedules();
    const schedulesByTherapist = new Map<string, PublicTherapistSchedule>();

    for (const schedule of schedules) {
      const currentSchedule = schedulesByTherapist.get(schedule.therapistId);
      const slot = {
        dayOfWeek: schedule.dayOfWeek,
        hour: schedule.hour,
        isAvailable: schedule.isAvailable,
      };

      if (currentSchedule) {
        currentSchedule.slots.push(slot);
        continue;
      }

      schedulesByTherapist.set(schedule.therapistId, {
        therapistId: schedule.therapistId,
        therapistName: schedule.therapistName,
        slots: [slot],
      });
    }

    return [...schedulesByTherapist.values()];
  },

  async getBookedSlotsForWeek(
    weekStart: string,
  ): Promise<BookedAppointmentSlot[]> {
    const bookedSlots = await appointmentRepository.findBookedSlotsForWeek({
      weekStart,
      weekEnd: addCalendarDays(weekStart, 5),
    });
    return bookedSlots;
  },

  async getUpcomingAvailability(): Promise<AvailableAppointmentSlot[]> {
    const currentDate = getCurrentDateInFlorida();
    const lastAppointmentDate = addCalendarDays(currentDate, 27);
    const weekStarts = Array.from({ length: 5 }, (_, weekIndex) =>
      addCalendarDays(getCurrentWeekStart(), weekIndex * 7),
    );
    const [therapists, bookedSlotsByWeek] = await Promise.all([
      this.getPublicSchedules(),
      Promise.all(
        weekStarts.map((weekStart) => this.getBookedSlotsForWeek(weekStart)),
      ),
    ]);
    const bookedSlotKeys = new Set(
      bookedSlotsByWeek
        .flat()
        .map(({ therapistId, appointmentDate, hour }) =>
          [therapistId, appointmentDate, hour].join(':'),
        ),
    );
    const availableSlots: AvailableAppointmentSlot[] = [];

    for (const weekStart of weekStarts) {
      for (let dayOffset = 0; dayOffset < 6; dayOffset += 1) {
        const appointmentDate = addCalendarDays(weekStart, dayOffset);
        if (appointmentDate > lastAppointmentDate) continue;
        const dayOfWeek = getDayOfWeek(appointmentDate);

        for (const therapist of therapists) {
          for (const slot of therapist.slots) {
            const slotKey = [
              therapist.therapistId,
              appointmentDate,
              slot.hour,
            ].join(':');

            if (
              slot.dayOfWeek === dayOfWeek &&
              slot.isAvailable &&
              isFutureAppointment(appointmentDate, slot.hour) &&
              !bookedSlotKeys.has(slotKey)
            ) {
              availableSlots.push({
                therapistId: therapist.therapistId,
                therapistName: therapist.therapistName,
                appointmentDate,
                hour: slot.hour,
              });
            }
          }
        }
      }
    }

    return availableSlots;
  },

  async getTherapistAppointmentsForWeek(
    therapistId: string,
    weekStart: string,
  ): Promise<TherapistAppointmentDetails[]> {
    const appointments =
      await appointmentRepository.findTherapistAppointmentsForWeek({
        therapistId,
        weekStart,
        weekEnd: addCalendarDays(weekStart, 5),
      });
    return appointments;
  },

  async getUpcomingForCustomer(
    customerId: string,
  ): Promise<CustomerAppointment[]> {
    const appointments = await appointmentRepository.findUpcomingForCustomer({
      customerId,
      fromDate: getCurrentDateInFlorida(),
    });
    const upcomingAppointments = appointments.filter((appointment) =>
      isFutureAppointment(appointment.appointmentDate, appointment.hour),
    );
    return upcomingAppointments;
  },

  async createReminderNotificationsForCustomer(
    customerId: string,
  ): Promise<void> {
    const appointmentDate = addCalendarDays(getCurrentDateInFlorida(), 1);
    const appointments =
      await appointmentRepository.findAppointmentsForReminder({
        appointmentDate,
        customerId,
      });

    for (const appointment of appointments) {
      await appointmentRepository.createReminderNotification({
        appointmentId: appointment.id,
        appointmentDate: appointment.appointmentDate,
      });
    }
  },

  async getNotificationsForUser(
    recipientId: string,
  ): Promise<AppointmentNotification[]> {
    const notificationRecords =
      await appointmentRepository.findNotificationsForUser(recipientId);
    const notifications = notificationRecords.map((notification) => ({
      id: notification.id,
      type: 'APPOINTMENT' as const,
      event: notification.event,
      appointmentDate: notification.appointmentDate,
      hour: notification.hour,
      previousAppointmentDate: notification.previousAppointmentDate,
      previousHour: notification.previousHour,
      priceCents:
        notification.status === 'BOOKED' ? notification.priceCents : null,
      counterpartyName:
        notification.recipientId === notification.therapistId
          ? notification.customerName
          : notification.therapistName,
      createdAt: notification.createdAt.toISOString(),
    }));
    return notifications;
  },

  async createBooking(
    { therapistId, appointmentDate, hour }: CreateAppointment,
    customerId: string,
  ): Promise<AppointmentBookingConfirmation> {
    const dayOfWeek = getDayOfWeek(appointmentDate);
    if (
      dayOfWeek < 1 ||
      dayOfWeek > 6 ||
      !isFutureAppointment(appointmentDate, hour)
    ) {
      throw new AppointmentSlotUnavailableError();
    }

    const appointment = await appointmentRepository.createBooking({
      therapistId,
      customerId,
      appointmentDate,
      dayOfWeek,
      hour,
      priceCents: APPOINTMENT_PRICE_CENTS,
    });
    if (!appointment) throw new AppointmentSlotUnavailableError();

    return {
      appointmentDate: appointment.appointmentDate,
      hour: appointment.hour,
      priceCents: appointment.priceCents,
      status: appointment.status,
    };
  },

  async manageCustomerBooking({
    appointmentId,
    customerId,
    change,
  }: {
    appointmentId: string;
    customerId: string;
    change: CustomerAppointmentChange;
  }): Promise<ManageAppointmentResult> {
    const currentAppointment =
      await appointmentRepository.findBookingForCustomer({
        appointmentId,
        customerId,
      });
    if (!currentAppointment) throw new AppointmentNotFoundError();

    if (
      !isFutureAppointment(
        currentAppointment.appointmentDate,
        currentAppointment.hour,
      )
    ) {
      throw new AppointmentSlotUnavailableError();
    }

    if (change.action === 'cancel') {
      const cancelledAppointment = await appointmentRepository.cancelBooking({
        appointmentId,
        customerId,
      });
      if (!cancelledAppointment) throw new AppointmentSlotUnavailableError();

      return {
        action: 'CANCELLED',
        appointmentId: cancelledAppointment.id,
        appointmentDate: cancelledAppointment.appointmentDate,
        hour: cancelledAppointment.hour,
        status: 'CANCELLED',
      };
    }

    const dayOfWeek = getDayOfWeek(change.appointmentDate);
    if (
      dayOfWeek < 1 ||
      dayOfWeek > 6 ||
      !isFutureAppointment(change.appointmentDate, change.hour) ||
      (currentAppointment.appointmentDate === change.appointmentDate &&
        currentAppointment.hour === change.hour)
    ) {
      throw new AppointmentSlotUnavailableError();
    }

    const rescheduledAppointment =
      await appointmentRepository.rescheduleBooking({
        appointmentId,
        customerId,
        appointmentDate: change.appointmentDate,
        dayOfWeek,
        hour: change.hour,
      });
    if (!rescheduledAppointment) throw new AppointmentSlotUnavailableError();

    return {
      action: 'RESCHEDULED',
      appointmentId: rescheduledAppointment.appointment.id,
      appointmentDate: rescheduledAppointment.appointment.appointmentDate,
      hour: rescheduledAppointment.appointment.hour,
      status: 'BOOKED',
      previousAppointmentDate: rescheduledAppointment.previousAppointmentDate,
      previousHour: rescheduledAppointment.previousHour,
    };
  },

  async updateSchedule(
    therapistId: string,
    { slots }: UpdateSchedule,
  ): Promise<ScheduleSlot[]> {
    const schedules = await appointmentRepository.replaceSchedule(
      therapistId,
      slots,
    );
    return schedules.map(({ dayOfWeek, hour, isAvailable }) => ({
      dayOfWeek,
      hour,
      isAvailable,
    }));
  },
};
