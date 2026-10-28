import 'server-only';

import { appointmentRepository } from './repository';
import type { ScheduleSlot } from './types';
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
