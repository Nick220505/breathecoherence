import { testApiHandler } from 'next-test-api-route-handler';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { paymentService } from '@/features/payments/service';

import { GET } from './route';

vi.mock('@/features/payments/service', () => ({
  paymentService: { cancelAbandonedOrders: vi.fn() },
}));

const authorizedRequest = {
  headers: { authorization: 'Bearer test-cron-secret' },
};

describe('Abandoned orders cron API', () => {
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
        expect(paymentService.cancelAbandonedOrders).not.toHaveBeenCalled();
      },
    });
  });

  test('answers what the job did', async () => {
    const runResult = { cancelledOrders: 2, failedOrders: 0 };
    vi.mocked(paymentService.cancelAbandonedOrders).mockResolvedValue(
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
    vi.mocked(paymentService.cancelAbandonedOrders).mockRejectedValue(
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
