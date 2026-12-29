import { testApiHandler } from 'next-test-api-route-handler';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { orderService } from '@/features/orders/service';

import { GET } from './route';

vi.mock('@/features/jobs/service', () => ({
  jobService: { run: (_name: string, job: () => unknown) => job() },
}));

vi.mock('@/features/orders/service', () => ({
  orderService: { sendMissingConfirmations: vi.fn() },
}));

const authorizedRequest = {
  headers: { authorization: 'Bearer test-cron-secret' },
};

describe('Order confirmations cron API', () => {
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
        expect(orderService.sendMissingConfirmations).not.toHaveBeenCalled();
      },
    });
  });

  test('answers what the job did', async () => {
    const runResult = { confirmationsSent: 2, confirmationsFailed: 1 };
    vi.mocked(orderService.sendMissingConfirmations).mockResolvedValue(
      runResult,
    );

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
    vi.mocked(orderService.sendMissingConfirmations).mockRejectedValue(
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
