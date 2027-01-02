import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { requestLimits } from './constants';
import { TooManyRequestsError } from './errors';
import { requestLimitRepository } from './repository';
import { requestLimitService } from './service';
import type { LimitedAction } from './types';

vi.mock('server-only', () => ({}));
vi.mock('./repository', () => ({
  requestLimitRepository: {
    recordRequest: vi.fn(),
    deleteCounters: vi.fn(),
    deleteStartedBefore: vi.fn(),
  },
}));

const now = new Date('2030-01-02T12:00:00Z');
const actions: LimitedAction[] = [
  'tax-calculation',
  'payment',
  'appointment-change',
  'sign-in',
  'code-email',
];

describe('requestLimitService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers({ now });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  test.each(actions)('accepts the last request of %s', async (action) => {
    for (const { maxRequests } of requestLimits[action])
      vi.mocked(requestLimitRepository.recordRequest).mockResolvedValueOnce(
        maxRequests,
      );

    await expect(
      requestLimitService.enforce(action, 'user-1'),
    ).resolves.toBeUndefined();
    for (const { periodInMilliseconds } of requestLimits[action])
      expect(requestLimitRepository.recordRequest).toHaveBeenCalledWith({
        counter: `${action}:${periodInMilliseconds}:user-1`,
        now,
        periodStart: new Date(now.getTime() - periodInMilliseconds),
      });
  });

  test.each(
    actions.flatMap((action) =>
      requestLimits[action].map((limit, position) => ({
        action,
        position,
        maxRequests: limit.maxRequests,
      })),
    ),
  )(
    'rejects request $maxRequests + 1 of $action',
    async ({ action, position, maxRequests }) => {
      vi.mocked(requestLimitRepository.recordRequest).mockResolvedValue(2);
      for (let earlier = 0; earlier < position; earlier += 1)
        vi.mocked(requestLimitRepository.recordRequest).mockResolvedValueOnce(
          2,
        );
      vi.mocked(requestLimitRepository.recordRequest).mockResolvedValueOnce(
        maxRequests + 1,
      );

      await expect(
        requestLimitService.enforce(action, 'user-1'),
      ).rejects.toThrow(TooManyRequestsError);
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

  test('a reset deletes every counter of the action', async () => {
    await requestLimitService.reset('sign-in', 'person-1');

    expect(
      requestLimitRepository.deleteCounters,
    ).toHaveBeenCalledExactlyOnceWith([
      'sign-in:900000:person-1',
      'sign-in:86400000:person-1',
    ]);
  });
});
