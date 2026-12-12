import 'server-only';

import { addCalendarDays, getDayOfWeek, isFutureAppointment } from './dates';
import { AppointmentSlotUnavailableError } from './errors';
import { appointmentRepository } from './repository';
import type {
  AppointmentBookingConfirmation,
  BookedAppointmentSlot,
  PublicTherapistSchedule,
  ScheduleSlot,
  TherapistAppointmentDetails,
} from './types';
import type { CreateAppointment, UpdateSchedule } from './validators';

export const appointmentService = {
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
    });
    if (!appointment) throw new AppointmentSlotUnavailableError();

    return {
      appointmentDate: appointment.appointmentDate,
      hour: appointment.hour,
      status: appointment.status,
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
