import { testApiHandler } from 'next-test-api-route-handler';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { paymentService } from '@/features/payments/service';

import { GET } from './route';

vi.mock('@/features/jobs/service', () => ({
  jobService: { run: (_name: string, job: () => unknown) => job() },
}));

vi.mock('@/features/payments/service', () => ({
  paymentService: { settleUnpaidOrders: vi.fn() },
}));

const authorizedRequest = {
  headers: { authorization: 'Bearer test-cron-secret' },
};

describe('Unpaid orders cron API', () => {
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
        expect(paymentService.settleUnpaidOrders).not.toHaveBeenCalled();
      },
    });
  });

  test('answers what the job did', async () => {
    const runResult = {
      recoveredOrders: 1,
      cancelledOrders: 2,
      failedOrders: 0,
    };
    vi.mocked(paymentService.settleUnpaidOrders).mockResolvedValue(runResult);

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
    vi.mocked(paymentService.settleUnpaidOrders).mockRejectedValue(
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
