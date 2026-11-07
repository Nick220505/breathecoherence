import 'server-only';

import { appointmentRepository } from './repository';
import type { PublicTherapistSchedule, ScheduleSlot } from './types';
import type { UpdateSchedule } from './validators';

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
