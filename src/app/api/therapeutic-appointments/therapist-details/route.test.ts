import { testApiHandler } from 'next-test-api-route-handler';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { appointmentService } from '@/features/appointments/service';

import { GET } from './route';

vi.mock('server-only', () => ({}));
vi.mock('@/features/appointments/service', () => ({
  appointmentService: {
    getTherapistAppointmentsForWeek: vi.fn(),
  },
}));

const mockGetSession = vi.hoisted(() => vi.fn());

vi.mock('@/features/auth/service', () => ({
  authService: { getSession: mockGetSession },
}));

describe('Therapeutic appointment details API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetSession.mockResolvedValue({
      user: { id: 'therapist-1', role: 'THERAPIST' },
    });
    vi.mocked(
      appointmentService.getTherapistAppointmentsForWeek,
    ).mockResolvedValue([
      {
        appointmentDate: '2027-01-04',
        hour: 9,
        status: 'BOOKED',
        customerName: 'Casey Customer',
        customerEmail: 'casey@example.com',
      },
    ]);
  });

  test('requires an authenticated therapist', async () => {
    mockGetSession.mockResolvedValue(null);

    await testApiHandler({
      appHandler: { GET },
      url: '/api/therapeutic-appointments/therapist-details?weekStart=2027-01-04',
      test: async ({ fetch }) => {
        const response = await fetch();

        expect(response.status).toBe(401);
        expect(
          appointmentService.getTherapistAppointmentsForWeek,
        ).not.toHaveBeenCalled();
      },
    });
  });

  test('rejects users without the therapist role', async () => {
    mockGetSession.mockResolvedValue({
      user: { id: 'customer-1', role: 'USER' },
    });

    await testApiHandler({
      appHandler: { GET },
      url: '/api/therapeutic-appointments/therapist-details?weekStart=2027-01-04',
      test: async ({ fetch }) => {
        const response = await fetch();

        expect(response.status).toBe(403);
        expect(
          appointmentService.getTherapistAppointmentsForWeek,
        ).not.toHaveBeenCalled();
      },
    });
  });

  test('returns details only for the authenticated therapist', async () => {
    await testApiHandler({
      appHandler: { GET },
      url: '/api/therapeutic-appointments/therapist-details?weekStart=2027-01-04',
      test: async ({ fetch }) => {
        const response = await fetch();

        expect(response.status).toBe(200);
        expect(await response.json()).toEqual([
          {
            appointmentDate: '2027-01-04',
            hour: 9,
            status: 'BOOKED',
            customerName: 'Casey Customer',
            customerEmail: 'casey@example.com',
          },
        ]);
        expect(
          appointmentService.getTherapistAppointmentsForWeek,
        ).toHaveBeenCalledWith('therapist-1', '2027-01-04');
      },
    });
  });

  test('rejects invalid week starts', async () => {
    await testApiHandler({
      appHandler: { GET },
      url: '/api/therapeutic-appointments/therapist-details?weekStart=2027-01-05',
      test: async ({ fetch }) => {
        const response = await fetch();

        expect(response.status).toBe(400);
        expect(
          appointmentService.getTherapistAppointmentsForWeek,
        ).not.toHaveBeenCalled();
      },
    });
  });
});
