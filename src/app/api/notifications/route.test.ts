import { testApiHandler } from 'next-test-api-route-handler';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { notificationService } from '@/features/notifications/service';

import { GET } from './route';

vi.mock('@/features/notifications/service', () => ({
  notificationService: { getForUser: vi.fn() },
}));

const mockGetSession = vi.hoisted(() => vi.fn());

vi.mock('@/features/auth/service', () => ({
  authService: { getSession: mockGetSession },
}));

describe('Notifications API Route', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetSession.mockResolvedValue({
      user: { id: 'employee-1', role: 'EMPLOYEE' },
    });
    vi.mocked(notificationService.getForUser).mockResolvedValue([
      {
        id: 'return-1',
        type: 'RETURN_REQUEST',
        requestType: 'RETURN',
        items: [],
        orderId: 'order-1',
        status: 'REQUESTED',
        reason: 'The item arrived damaged',
        refundCents: 2650,
        createdAt: '2026-01-02T00:00:00.000Z',
        customerName: 'Customer',
        customerEmail: 'customer@example.com',
      },
    ]);
  });

  test('returns notifications scoped to the authenticated role', async () => {
    await testApiHandler({
      appHandler: { GET },
      url: '/api/notifications?locale=es',
      test: async ({ fetch }) => {
        const response = await fetch();

        expect(response.status).toBe(200);
        expect(await response.json()).toHaveLength(1);
        expect(notificationService.getForUser).toHaveBeenCalledWith(
          'employee-1',
          'EMPLOYEE',
          'es',
        );
      },
    });
  });

  test('HU4.8 returns appointment event notifications for the authenticated therapist', async () => {
    const appointmentNotification = {
      id: 'appointment-event-1',
      type: 'APPOINTMENT' as const,
      event: 'BOOKED' as const,
      appointmentDate: '2027-01-04',
      hour: 9,
      previousAppointmentDate: null,
      previousHour: null,
      counterpartyName: 'Casey Customer',
      priceCents: 5_000,
      isUnread: true,
      createdAt: '2026-12-12T12:00:00.000Z',
    };
    mockGetSession.mockResolvedValue({
      user: { id: 'therapist-1', role: 'THERAPIST' },
    });
    vi.mocked(notificationService.getForUser).mockResolvedValue([
      appointmentNotification,
    ]);

    await testApiHandler({
      appHandler: { GET },
      test: async ({ fetch }) => {
        const response = await fetch();

        expect(response.status).toBe(200);
        expect(await response.json()).toEqual([appointmentNotification]);
        expect(notificationService.getForUser).toHaveBeenCalledWith(
          'therapist-1',
          'THERAPIST',
          'en',
        );
      },
    });
  });

  test('requires authentication', async () => {
    mockGetSession.mockResolvedValue(null);

    await testApiHandler({
      appHandler: { GET },
      test: async ({ fetch }) => {
        const response = await fetch();
        expect(response.status).toBe(401);
        expect(notificationService.getForUser).not.toHaveBeenCalled();
      },
    });
  });
});
