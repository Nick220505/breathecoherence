import { testApiHandler } from 'next-test-api-route-handler';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { appointmentService } from '@/features/appointments/service';

import { GET } from './route';

vi.mock('@/features/jobs/service', () => ({
  jobService: { run: (_name: string, job: () => unknown) => job() },
}));

vi.mock('@/features/appointments/service', () => ({
  appointmentService: { sendDailyReminders: vi.fn() },
}));

describe('Appointment reminder cron API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('CRON_SECRET', 'test-cron-secret');
    vi.mocked(appointmentService.sendDailyReminders).mockResolvedValue({
      remindersSent: 2,
      remindersFailed: 0,
    });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  test('rejects requests without the cron bearer token', async () => {
    await testApiHandler({
      appHandler: { GET },
      test: async ({ fetch }) => {
        const response = await fetch();

        expect(response.status).toBe(401);
        expect(appointmentService.sendDailyReminders).not.toHaveBeenCalled();
      },
    });
  });

  test('rejects a wrong cron bearer token', async () => {
    await testApiHandler({
      appHandler: { GET },
      test: async ({ fetch }) => {
        const response = await fetch({
          headers: { authorization: 'Bearer another-secret' },
        });

        expect(response.status).toBe(401);
        expect(appointmentService.sendDailyReminders).not.toHaveBeenCalled();
      },
    });
  });

  test('runs the reminder service for an authorized cron request', async () => {
    await testApiHandler({
      appHandler: { GET },
      test: async ({ fetch }) => {
        const response = await fetch({
          headers: { authorization: 'Bearer test-cron-secret' },
        });

        expect(response.status).toBe(200);
        expect(await response.json()).toEqual({
          remindersSent: 2,
          remindersFailed: 0,
        });
        expect(appointmentService.sendDailyReminders).toHaveBeenCalledOnce();
      },
    });
  });

  test('reports missing cron configuration', async () => {
    vi.stubEnv('CRON_SECRET', '');

    await testApiHandler({
      appHandler: { GET },
      test: async ({ fetch }) => {
        const response = await fetch();

        expect(response.status).toBe(500);
        expect(appointmentService.sendDailyReminders).not.toHaveBeenCalled();
      },
    });
  });
});
