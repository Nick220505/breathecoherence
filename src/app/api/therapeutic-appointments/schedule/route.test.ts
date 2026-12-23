import { testApiHandler } from 'next-test-api-route-handler';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { appointmentService } from '@/features/appointments/service';

import { GET, PUT } from './route';

vi.mock('server-only', () => ({}));
vi.mock('@/features/appointments/service', () => ({
  appointmentService: {
    getPublicSchedules: vi.fn(),
    updateSchedule: vi.fn(),
  },
}));

const mockGetSession = vi.hoisted(() => vi.fn());

vi.mock('@/features/auth/service', () => ({
  authService: { getSession: mockGetSession },
}));

const validSlots = Array.from({ length: 50 }, (_, index) => ({
  dayOfWeek: (index % 5) + 1,
  hour: 7 + Math.floor(index / 5),
  isAvailable: index % 2 === 0,
}));

describe('Therapeutic appointment schedule API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(appointmentService.getPublicSchedules).mockResolvedValue([
      {
        therapistId: 'therapist-1',
        therapistName: 'Alex',
        slots: [{ dayOfWeek: 1, hour: 9, isAvailable: true }],
      },
    ]);
  });

  test('returns therapist schedules publicly', async () => {
    await testApiHandler({
      appHandler: { GET },
      test: async ({ fetch }) => {
        const response = await fetch();

        expect(response.status).toBe(200);
        expect(await response.json()).toHaveLength(1);
        expect(appointmentService.getPublicSchedules).toHaveBeenCalledOnce();
      },
    });
  });

  test('requires a therapist session to update a schedule', async () => {
    mockGetSession.mockResolvedValue(null);

    await testApiHandler({
      appHandler: { PUT },
      test: async ({ fetch }) => {
        const response = await fetch({
          method: 'PUT',
          body: JSON.stringify({ slots: validSlots }),
        });

        expect(response.status).toBe(401);
        expect(appointmentService.updateSchedule).not.toHaveBeenCalled();
      },
    });
  });

  test('rejects non-therapist schedule updates', async () => {
    mockGetSession.mockResolvedValue({
      user: { id: 'employee-1', role: 'EMPLOYEE' },
    });

    await testApiHandler({
      appHandler: { PUT },
      test: async ({ fetch }) => {
        const response = await fetch({
          method: 'PUT',
          body: JSON.stringify({ slots: validSlots }),
        });

        expect(response.status).toBe(403);
        expect(appointmentService.updateSchedule).not.toHaveBeenCalled();
      },
    });
  });

  test('updates a valid therapist schedule', async () => {
    mockGetSession.mockResolvedValue({
      user: { id: 'therapist-1', role: 'THERAPIST' },
    });
    vi.mocked(appointmentService.updateSchedule).mockResolvedValue(validSlots);

    await testApiHandler({
      appHandler: { PUT },
      test: async ({ fetch }) => {
        const response = await fetch({
          method: 'PUT',
          body: JSON.stringify({ slots: validSlots }),
        });

        expect(response.status).toBe(200);
        expect(appointmentService.updateSchedule).toHaveBeenCalledWith(
          'therapist-1',
          { slots: validSlots },
        );
      },
    });
  });

  test('rejects an incomplete schedule', async () => {
    mockGetSession.mockResolvedValue({
      user: { id: 'therapist-1', role: 'THERAPIST' },
    });

    await testApiHandler({
      appHandler: { PUT },
      test: async ({ fetch }) => {
        const response = await fetch({
          method: 'PUT',
          body: JSON.stringify({ slots: validSlots.slice(0, 49) }),
        });

        expect(response.status).toBe(400);
        expect(appointmentService.updateSchedule).not.toHaveBeenCalled();
      },
    });
  });
});
