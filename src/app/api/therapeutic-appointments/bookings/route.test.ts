import { testApiHandler } from 'next-test-api-route-handler';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import {
  AppointmentSlotUnavailableError,
  TooManyAppointmentsError,
} from '@/features/appointments/errors';
import { appointmentService } from '@/features/appointments/service';
import { TooManyRequestsError } from '@/features/request-limits/errors';

import { POST } from './route';

vi.mock('server-only', () => ({}));
vi.mock('@/features/appointments/service', () => ({
  appointmentService: {
    createBooking: vi.fn(),
  },
}));

const mockGetSession = vi.hoisted(() => vi.fn());

vi.mock('@/features/auth/service', () => ({
  authService: { getSession: mockGetSession },
}));

const validAppointment = {
  therapistId: 'therapist-1',
  appointmentDate: '2027-01-04',
  hour: 9,
};

describe('Therapeutic appointment bookings API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetSession.mockResolvedValue({
      user: { id: 'customer-1', role: 'USER' },
    });
    vi.mocked(appointmentService.createBooking).mockResolvedValue({
      appointmentDate: '2027-01-04',
      hour: 9,
      priceCents: 5_000,
      status: 'BOOKED',
    });
  });

  test('requires a customer session', async () => {
    mockGetSession.mockResolvedValue(null);

    await testApiHandler({
      appHandler: { POST },
      test: async ({ fetch }) => {
        const response = await fetch({
          method: 'POST',
          body: JSON.stringify(validAppointment),
        });

        expect(response.status).toBe(401);
        expect(appointmentService.createBooking).not.toHaveBeenCalled();
      },
    });
  });

  test('rejects non-customer roles', async () => {
    mockGetSession.mockResolvedValue({
      user: { id: 'therapist-1', role: 'THERAPIST' },
    });

    await testApiHandler({
      appHandler: { POST },
      test: async ({ fetch }) => {
        const response = await fetch({
          method: 'POST',
          body: JSON.stringify(validAppointment),
        });

        expect(response.status).toBe(403);
        expect(appointmentService.createBooking).not.toHaveBeenCalled();
      },
    });
  });

  test('validates booking input', async () => {
    await testApiHandler({
      appHandler: { POST },
      test: async ({ fetch }) => {
        const response = await fetch({
          method: 'POST',
          body: JSON.stringify({ ...validAppointment, hour: 17 }),
        });

        expect(response.status).toBe(400);
        expect(appointmentService.createBooking).not.toHaveBeenCalled();
      },
    });
  });

  test('creates a booking for the authenticated customer', async () => {
    await testApiHandler({
      appHandler: { POST },
      test: async ({ fetch }) => {
        const response = await fetch({
          method: 'POST',
          body: JSON.stringify(validAppointment),
        });
        const responseBody: unknown = await response.json();

        expect(response.status).toBe(201);
        expect(responseBody).toEqual({
          appointmentDate: '2027-01-04',
          hour: 9,
          priceCents: 5_000,
          status: 'BOOKED',
        });
        expect(JSON.stringify(responseBody)).not.toContain('customer');
        expect(appointmentService.createBooking).toHaveBeenCalledWith(
          validAppointment,
          'customer-1',
          'en',
        );
      },
    });
  });

  test.each([
    { error: new AppointmentSlotUnavailableError(), status: 409 },
    { error: new TooManyAppointmentsError(), status: 409 },
    { error: new TooManyRequestsError(), status: 429 },
  ])('answers $status to $error.name', async ({ error, status }) => {
    vi.mocked(appointmentService.createBooking).mockRejectedValue(error);

    await testApiHandler({
      appHandler: { POST },
      test: async ({ fetch }) => {
        const response = await fetch({
          method: 'POST',
          body: JSON.stringify(validAppointment),
        });

        expect(response.status).toBe(status);
        expect(await response.json()).toMatchObject({ errorCode: error.name });
      },
    });
  });
});
