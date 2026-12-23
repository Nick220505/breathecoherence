import { testApiHandler } from 'next-test-api-route-handler';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { appointmentService } from '@/features/appointments/service';

import { PATCH } from './route';

const mockGetSession = vi.hoisted(() => vi.fn());

vi.mock('@/features/auth/service', () => ({
  authService: { getSession: mockGetSession },
}));
vi.mock('@/features/appointments/service', () => ({
  appointmentService: { markNotificationsAsRead: vi.fn() },
}));

const patchNotifications = async (body: unknown) => {
  let status = 0;
  await testApiHandler({
    appHandler: { PATCH },
    test: async ({ fetch }) => {
      const response = await fetch({
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
      status = response.status;
    },
  });
  return status;
};

describe('Appointment notifications API Route', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetSession.mockResolvedValue({
      user: { id: 'therapist-1', role: 'THERAPIST' },
    });
  });

  test('marks the notifications of the signed-in user as read', async () => {
    const body = { notificationIds: ['notification-1', 'notification-2'] };

    expect(await patchNotifications(body)).toBe(204);
    expect(appointmentService.markNotificationsAsRead).toHaveBeenCalledWith(
      'therapist-1',
      body,
    );
  });

  test('requires a session', async () => {
    mockGetSession.mockResolvedValue(null);

    expect(
      await patchNotifications({ notificationIds: ['notification-1'] }),
    ).toBe(401);
    expect(appointmentService.markNotificationsAsRead).not.toHaveBeenCalled();
  });

  test.each([
    { notificationIds: [] },
    { notificationIds: Array.from({ length: 21 }, String) },
    {},
  ])('rejects an invalid list', async (body) => {
    expect(await patchNotifications(body)).toBe(400);
    expect(appointmentService.markNotificationsAsRead).not.toHaveBeenCalled();
  });

  test('returns an error when the update fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.mocked(appointmentService.markNotificationsAsRead).mockRejectedValue(
      new Error('Database unavailable'),
    );

    expect(
      await patchNotifications({ notificationIds: ['notification-1'] }),
    ).toBe(500);
  });
});
