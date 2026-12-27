import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { requestLimits } from './constants';
import { TooManyRequestsError } from './errors';
import { requestLimitRepository } from './repository';
import { requestLimitService } from './service';

vi.mock('server-only', () => ({}));
vi.mock('./repository', () => ({
  requestLimitRepository: {
    recordRequest: vi.fn(),
    deleteStartedBefore: vi.fn(),
  },
}));

const now = new Date('2030-01-02T12:00:00Z');

describe('requestLimitService.enforce', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers({ now });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  test.each([
    { action: 'tax-calculation', periodStart: '2030-01-02T11:00:00Z' },
    { action: 'payment', periodStart: '2030-01-02T11:00:00Z' },
    { action: 'appointment-change', periodStart: '2030-01-01T12:00:00Z' },
  ] as const)(
    'accepts the last request of $action and rejects the next one',
    async ({ action, periodStart }) => {
      const { maxRequests } = requestLimits[action];
      vi.mocked(requestLimitRepository.recordRequest)
        .mockResolvedValueOnce(maxRequests)
        .mockResolvedValueOnce(maxRequests + 1);

      await expect(
        requestLimitService.enforce(action, 'user-1'),
      ).resolves.toBeUndefined();
      await expect(
        requestLimitService.enforce(action, 'user-1'),
      ).rejects.toThrow(TooManyRequestsError);
      expect(requestLimitRepository.recordRequest).toHaveBeenCalledWith({
        counter: `${action}:user-1`,
        now,
        periodStart: new Date(periodStart),
      });
    },
  );

  test('the first request of a period deletes the counters nobody needs', async () => {
    vi.mocked(requestLimitRepository.recordRequest)
      .mockResolvedValueOnce(1)
      .mockResolvedValueOnce(2);

    await requestLimitService.enforce('payment', 'user-1');
    await requestLimitService.enforce('payment', 'user-1');

    expect(
      requestLimitRepository.deleteStartedBefore,
    ).toHaveBeenCalledExactlyOnceWith(new Date('2030-01-01T12:00:00Z'));
  });
});
