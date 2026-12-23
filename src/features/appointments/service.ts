import 'server-only';

import { APPOINTMENT_PRICE_CENTS, WORKING_DAYS } from './constants';
import {
  addCalendarDays,
  getCurrentDateInFlorida,
  getDayOfWeek,
  isFutureAppointment,
} from './dates';
import {
  AppointmentNotFoundError,
  AppointmentSlotUnavailableError,
  ScheduleBlockNotAllowedError,
} from './errors';
import { appointmentRepository } from './repository';
import type {
  AppointmentBookingConfirmation,
  AppointmentNotification,
  AppointmentSlot,
  AvailableAppointmentSlot,
  CustomerAppointment,
  DailyAppointmentDemand,
  ManageAppointmentResult,
  PublicTherapistSchedule,
  ScheduledAppointmentSlot,
  ScheduleSlot,
  TherapistAppointmentDetails,
} from './types';
import type {
  CreateAppointment,
  CustomerAppointmentChange,
  ReadAppointmentNotifications,
  UpdateSchedule,
  UpdateScheduleBlocks,
} from './validators';

const getSlotKey = ({ therapistId, appointmentDate, hour }: AppointmentSlot) =>
  [therapistId, appointmentDate, hour].join(':');

const getSlotsByStatus = async ({
  startDate,
  endDate,
}: {
  startDate: string;
  endDate: string;
}) => {
  const [schedules, bookedSlots, blockedSlots] = await Promise.all([
    appointmentRepository.findPublicSchedules(),
    appointmentRepository.findBookedSlots({ startDate, endDate }),
    appointmentRepository.findBlockedSlots({ startDate, endDate }),
  ]);
  const takenSlotKeys = new Set(
    [...bookedSlots, ...blockedSlots].map(getSlotKey),
  );
  const availableSlots: AvailableAppointmentSlot[] = [];

  for (
    let appointmentDate = startDate;
    appointmentDate <= endDate;
    appointmentDate = addCalendarDays(appointmentDate, 1)
  ) {
    const dayOfWeek = getDayOfWeek(appointmentDate);

    for (const schedule of schedules) {
      const slot = {
        therapistId: schedule.therapistId,
        therapistName: schedule.therapistName,
        appointmentDate,
        hour: schedule.hour,
      };

      if (
        schedule.isAvailable &&
        schedule.dayOfWeek === dayOfWeek &&
        isFutureAppointment(appointmentDate, schedule.hour) &&
        !takenSlotKeys.has(getSlotKey(slot))
      ) {
        availableSlots.push(slot);
      }
    }
  }

  return { availableSlots, bookedSlots, blockedSlots };
};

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

  async getSlotsForWeek(
    weekStart: string,
  ): Promise<ScheduledAppointmentSlot[]> {
    const { availableSlots, bookedSlots, blockedSlots } =
      await getSlotsByStatus({
        startDate: weekStart,
        endDate: addCalendarDays(weekStart, 6),
      });
    return [
      ...availableSlots.map(({ therapistId, appointmentDate, hour }) => ({
        therapistId,
        appointmentDate,
        hour,
        status: 'AVAILABLE' as const,
      })),
      ...bookedSlots.map((slot) => ({ ...slot, status: 'BOOKED' as const })),
      ...blockedSlots
        .filter((slot) => isFutureAppointment(slot.appointmentDate, slot.hour))
        .map((slot) => ({ ...slot, status: 'BLOCKED' as const })),
    ];
  },

  async getUpcomingAvailability(): Promise<AvailableAppointmentSlot[]> {
    const startDate = getCurrentDateInFlorida();
    const { availableSlots } = await getSlotsByStatus({
      startDate,
      endDate: addCalendarDays(startDate, 27),
    });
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
        weekEnd: addCalendarDays(weekStart, 6),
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
      isUnread: notification.readAt === null,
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
      !WORKING_DAYS.includes(dayOfWeek) ||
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
      !WORKING_DAYS.includes(dayOfWeek) ||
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

  async markNotificationsAsRead(
    recipientId: string,
    { notificationIds }: ReadAppointmentNotifications,
  ): Promise<void> {
    await appointmentRepository.updateNotificationsAsRead({
      recipientId,
      notificationIds,
    });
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

  async updateScheduleBlocks(
    therapistId: string,
    { blockDate, hours, isBlocked }: UpdateScheduleBlocks,
  ): Promise<void> {
    if (!isBlocked) {
      await appointmentRepository.deleteScheduleBlocks({
        therapistId,
        blockDate,
        hours,
      });
      return;
    }

    const dayOfWeek = getDayOfWeek(blockDate);
    if (
      !WORKING_DAYS.includes(dayOfWeek) ||
      hours.some((hour) => !isFutureAppointment(blockDate, hour))
    ) {
      throw new ScheduleBlockNotAllowedError();
    }

    const blocksCreated = await appointmentRepository.createScheduleBlocks({
      therapistId,
      blockDate,
      dayOfWeek,
      hours,
    });
    if (!blocksCreated) throw new ScheduleBlockNotAllowedError();
  },
};
