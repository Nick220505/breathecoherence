import { testApiHandler } from 'next-test-api-route-handler';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import {
  addCalendarDays,
  getCurrentWeekStart,
} from '@/features/appointments/dates';
import {
  AppointmentNotFoundError,
  AppointmentSlotUnavailableError,
} from '@/features/appointments/errors';
import { appointmentService } from '@/features/appointments/service';
import { TooManyRequestsError } from '@/features/request-limits/errors';

import { PATCH } from './route';

vi.mock('server-only', () => ({}));
vi.mock('@/features/appointments/service', () => ({
  appointmentService: {
    manageCustomerBooking: vi.fn(),
  },
}));

const mockGetSession = vi.hoisted(() => vi.fn());

vi.mock('@/features/auth/service', () => ({
  authService: { getSession: mockGetSession },
}));

describe('Therapeutic appointment booking management API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetSession.mockResolvedValue({
      user: { id: 'customer-1', role: 'USER' },
    });
    vi.mocked(appointmentService.manageCustomerBooking).mockResolvedValue({
      action: 'CANCELLED',
      appointmentId: 'appointment-1',
      appointmentDate: addCalendarDays(getCurrentWeekStart(), 7),
      hour: 9,
      status: 'CANCELLED',
    });
  });

  test('requires an authenticated customer', async () => {
    mockGetSession.mockResolvedValue(null);

    await testApiHandler({
      appHandler: { PATCH },
      params: { id: 'appointment-1' },
      test: async ({ fetch }) => {
        const response = await fetch({
          method: 'PATCH',
          body: JSON.stringify({ action: 'cancel' }),
        });

        expect(response.status).toBe(401);
        expect(appointmentService.manageCustomerBooking).not.toHaveBeenCalled();
      },
    });
  });

  test('rejects non-customer roles', async () => {
    mockGetSession.mockResolvedValue({
      user: { id: 'therapist-1', role: 'THERAPIST' },
    });

    await testApiHandler({
      appHandler: { PATCH },
      params: { id: 'appointment-1' },
      test: async ({ fetch }) => {
        const response = await fetch({
          method: 'PATCH',
          body: JSON.stringify({ action: 'cancel' }),
        });

        expect(response.status).toBe(403);
        expect(appointmentService.manageCustomerBooking).not.toHaveBeenCalled();
      },
    });
  });

  test('validates cancellation and rescheduling bodies', async () => {
    await testApiHandler({
      appHandler: { PATCH },
      params: { id: 'appointment-1' },
      test: async ({ fetch }) => {
        const response = await fetch({
          method: 'PATCH',
          body: JSON.stringify({
            action: 'reschedule',
            appointmentDate: 'invalid',
            hour: 20,
          }),
        });

        expect(response.status).toBe(400);
        expect(appointmentService.manageCustomerBooking).not.toHaveBeenCalled();
      },
    });
  });

  test('updates only the authenticated customer booking', async () => {
    const appointmentDate = addCalendarDays(getCurrentWeekStart(), 7);

    await testApiHandler({
      appHandler: { PATCH },
      url: '/api/therapeutic-appointments/bookings/appointment-1',
      params: { id: 'appointment-1' },
      test: async ({ fetch }) => {
        const response = await fetch({
          method: 'PATCH',
          body: JSON.stringify({ action: 'cancel' }),
        });

        expect(response.status).toBe(200);
        expect(await response.json()).toEqual({
          action: 'CANCELLED',
          appointmentId: 'appointment-1',
          appointmentDate,
          hour: 9,
          status: 'CANCELLED',
        });
        expect(appointmentService.manageCustomerBooking).toHaveBeenCalledWith({
          appointmentId: 'appointment-1',
          customerId: 'customer-1',
          change: { action: 'cancel' },
          locale: 'en',
        });
      },
    });
  });

  test('returns not found for appointments the customer does not own', async () => {
    vi.mocked(appointmentService.manageCustomerBooking).mockRejectedValue(
      new AppointmentNotFoundError(),
    );

    await testApiHandler({
      appHandler: { PATCH },
      params: { id: 'appointment-1' },
      test: async ({ fetch }) => {
        const response = await fetch({
          method: 'PATCH',
          body: JSON.stringify({ action: 'cancel' }),
        });

        expect(response.status).toBe(404);
      },
    });
  });

  test.each([
    { error: new AppointmentSlotUnavailableError(), status: 409 },
    { error: new TooManyRequestsError(), status: 429 },
  ])('answers $status to $error.name', async ({ error, status }) => {
    vi.mocked(appointmentService.manageCustomerBooking).mockRejectedValue(
      error,
    );

    await testApiHandler({
      appHandler: { PATCH },
      params: { id: 'appointment-1' },
      test: async ({ fetch }) => {
        const response = await fetch({
          method: 'PATCH',
          body: JSON.stringify({ action: 'cancel' }),
        });

        expect(response.status).toBe(status);
        expect(await response.json()).toMatchObject({ errorCode: error.name });
      },
    });
  });
});
