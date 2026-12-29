import { NextRequest } from 'next/server';
import { afterEach, expect, test, vi } from 'vitest';

import { JOB_MAX_HOURS } from '@/features/jobs/constants';

const { mockRun } = vi.hoisted(() => ({ mockRun: vi.fn() }));

vi.mock('server-only', () => ({}));
vi.mock('@/features/jobs/service', () => ({ jobService: { run: mockRun } }));
vi.mock('@/features/appointments/service', () => ({ appointmentService: {} }));
vi.mock('@/features/auth/service', () => ({ authService: {} }));
vi.mock('@/features/orders/service', () => ({ orderService: {} }));
vi.mock('@/features/payments/service', () => ({ paymentService: {} }));

afterEach(() => {
  vi.unstubAllEnvs();
});

test.each(Object.keys(JOB_MAX_HOURS))(
  '%s records its run under its own name',
  async (name) => {
    vi.stubEnv('CRON_SECRET', 'test-cron-secret');
    mockRun.mockResolvedValue({});
    const { GET } = await import(`./${name}/route.ts`);

    const response = await GET(
      new NextRequest(`https://example.com/api/cron/${name}`, {
        headers: { authorization: 'Bearer test-cron-secret' },
      }),
    );

    expect(response.status).toBe(200);
    expect(mockRun).toHaveBeenLastCalledWith(name, expect.any(Function));
  },
);
