import { testApiHandler } from 'next-test-api-route-handler';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { ScheduleBlockNotAllowedError } from '@/features/appointments/errors';
import { appointmentService } from '@/features/appointments/service';

import { PUT } from './route';

vi.mock('server-only', () => ({}));
vi.mock('@/features/appointments/service', () => ({
  appointmentService: { updateScheduleBlocks: vi.fn() },
}));

const mockGetSession = vi.hoisted(() => vi.fn());

vi.mock('@/features/auth/service', () => ({
  authService: { getSession: mockGetSession },
}));

const scheduleBlocks = {
  blockDate: '2027-01-04',
  hours: [9, 10],
  isBlocked: true,
};

describe('Therapist schedule blocks API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetSession.mockResolvedValue({
      user: { id: 'therapist-1', role: 'THERAPIST' },
    });
    vi.mocked(appointmentService.updateScheduleBlocks).mockResolvedValue();
  });

  test('blocks hours in the schedule of the authenticated therapist', async () => {
    await testApiHandler({
      appHandler: { PUT },
      test: async ({ fetch }) => {
        const response = await fetch({
          method: 'PUT',
          body: JSON.stringify(scheduleBlocks),
        });

        expect(response.status).toBe(204);
        expect(appointmentService.updateScheduleBlocks).toHaveBeenCalledWith(
          'therapist-1',
          scheduleBlocks,
        );
      },
    });
  });

  test.each([
    ['a visitor', null, 401],
    ['a customer', { user: { id: 'customer-1', role: 'USER' } }, 403],
    ['an administrator', { user: { id: 'admin-1', role: 'ADMIN' } }, 403],
  ])('rejects %s', async (_description, session, expectedStatus) => {
    mockGetSession.mockResolvedValue(session);

    await testApiHandler({
      appHandler: { PUT },
      test: async ({ fetch }) => {
        const response = await fetch({
          method: 'PUT',
          body: JSON.stringify(scheduleBlocks),
        });

        expect(response.status).toBe(expectedStatus);
        expect(appointmentService.updateScheduleBlocks).not.toHaveBeenCalled();
      },
    });
  });

  test('rejects hours outside the workday', async () => {
    await testApiHandler({
      appHandler: { PUT },
      test: async ({ fetch }) => {
        const response = await fetch({
          method: 'PUT',
          body: JSON.stringify({ ...scheduleBlocks, hours: [18] }),
        });

        expect(response.status).toBe(400);
        expect(appointmentService.updateScheduleBlocks).not.toHaveBeenCalled();
      },
    });
  });

  test('reports hours that cannot be blocked', async () => {
    vi.mocked(appointmentService.updateScheduleBlocks).mockRejectedValue(
      new ScheduleBlockNotAllowedError(),
    );

    await testApiHandler({
      appHandler: { PUT },
      test: async ({ fetch }) => {
        const response = await fetch({
          method: 'PUT',
          body: JSON.stringify(scheduleBlocks),
        });

        expect(response.status).toBe(409);
        expect(await response.json()).toMatchObject({
          errorCode: 'ScheduleBlockNotAllowedError',
        });
      },
    });
  });
});
