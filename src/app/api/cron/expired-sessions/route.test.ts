import { testApiHandler } from 'next-test-api-route-handler';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { authService } from '@/features/auth/service';

import { GET } from './route';

vi.mock('@/features/jobs/service', () => ({
  jobService: { run: (_name: string, job: () => unknown) => job() },
}));

vi.mock('@/features/auth/service', () => ({
  authService: { deleteExpiredSessions: vi.fn() },
}));

const authorizedRequest = {
  headers: { authorization: 'Bearer test-cron-secret' },
};

describe('Expired sessions cron API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('CRON_SECRET', 'test-cron-secret');
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  test('does nothing without the cron bearer token', async () => {
    await testApiHandler({
      appHandler: { GET },
      test: async ({ fetch }) => {
        const response = await fetch();

        expect(response.status).toBe(401);
        expect(authService.deleteExpiredSessions).not.toHaveBeenCalled();
      },
    });
  });

  test('answers what the job did', async () => {
    const runResult = { deletedSessions: 2 };
    vi.mocked(authService.deleteExpiredSessions).mockResolvedValue(runResult);

    await testApiHandler({
      appHandler: { GET },
      test: async ({ fetch }) => {
        const response = await fetch(authorizedRequest);

        expect(response.status).toBe(200);
        expect(await response.json()).toEqual(runResult);
      },
    });
  });

  test('reports a job that failed', async () => {
    vi.mocked(authService.deleteExpiredSessions).mockRejectedValue(
      new Error('Database down'),
    );

    await testApiHandler({
      appHandler: { GET },
      test: async ({ fetch }) => {
        const response = await fetch(authorizedRequest);

        expect(response.status).toBe(500);
        expect(console.error).toHaveBeenCalled();
      },
    });
  });
});
