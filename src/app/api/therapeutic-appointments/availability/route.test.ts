import { testApiHandler } from 'next-test-api-route-handler';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { appointmentService } from '@/features/appointments/service';

import { GET } from './route';

vi.mock('server-only', () => ({}));
vi.mock('@/features/appointments/service', () => ({
  appointmentService: {
    getSlotsForWeek: vi.fn(),
  },
}));

describe('Therapeutic appointment availability API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(appointmentService.getSlotsForWeek).mockResolvedValue([
      {
        therapistId: 'therapist-1',
        appointmentDate: '2027-01-04',
        hour: 9,
        status: 'BOOKED',
      },
    ]);
  });

  test('returns the slots of a week without customer information', async () => {
    await testApiHandler({
      appHandler: { GET },
      url: '/api/therapeutic-appointments/availability?weekStart=2027-01-04',
      test: async ({ fetch }) => {
        const response = await fetch();
        const responseBody: unknown = await response.json();

        expect(response.status).toBe(200);
        expect(responseBody).toEqual([
          {
            therapistId: 'therapist-1',
            appointmentDate: '2027-01-04',
            hour: 9,
            status: 'BOOKED',
          },
        ]);
        expect(JSON.stringify(responseBody)).not.toContain('customer');
      },
    });
  });

  test('rejects a week start that is not Monday', async () => {
    await testApiHandler({
      appHandler: { GET },
      url: '/api/therapeutic-appointments/availability?weekStart=2027-01-05',
      test: async ({ fetch }) => {
        const response = await fetch();

        expect(response.status).toBe(400);
        expect(appointmentService.getSlotsForWeek).not.toHaveBeenCalled();
      },
    });
  });

  test('requires a valid week start date', async () => {
    await testApiHandler({
      appHandler: { GET },
      url: '/api/therapeutic-appointments/availability?weekStart=invalid',
      test: async ({ fetch }) => {
        const response = await fetch();

        expect(response.status).toBe(400);
        expect(appointmentService.getSlotsForWeek).not.toHaveBeenCalled();
      },
    });
  });
});
