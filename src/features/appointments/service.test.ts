import { beforeEach, describe, expect, test, vi } from 'vitest';

import { appointmentRepository } from './repository';
import { appointmentService } from './service';

vi.mock('server-only', () => ({}));
vi.mock('./repository', () => ({
  appointmentRepository: {
    findSchedule: vi.fn(),
    findPublicSchedules: vi.fn(),
  },
}));

describe('AppointmentService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('returns only the schedule fields for a therapist', async () => {
    vi.mocked(appointmentRepository.findSchedule).mockResolvedValue([
      {
        id: 'slot-1',
        therapistId: 'therapist-1',
        dayOfWeek: 1,
        hour: 9,
        isAvailable: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ]);

    await expect(
      appointmentService.getSchedule('therapist-1'),
    ).resolves.toEqual([{ dayOfWeek: 1, hour: 9, isAvailable: true }]);
  });

  test('groups public schedules by therapist', async () => {
    vi.mocked(appointmentRepository.findPublicSchedules).mockResolvedValue([
      {
        therapistId: 'therapist-1',
        therapistName: 'Alex',
        dayOfWeek: 1,
        hour: 9,
        isAvailable: true,
      },
      {
        therapistId: 'therapist-1',
        therapistName: 'Alex',
        dayOfWeek: 2,
        hour: 10,
        isAvailable: false,
      },
    ]);

    await expect(appointmentService.getPublicSchedules()).resolves.toEqual([
      {
        therapistId: 'therapist-1',
        therapistName: 'Alex',
        slots: [
          { dayOfWeek: 1, hour: 9, isAvailable: true },
          { dayOfWeek: 2, hour: 10, isAvailable: false },
        ],
      },
    ]);
  });
});
