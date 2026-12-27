import 'server-only';

import { LONGEST_PERIOD_IN_MILLISECONDS, requestLimits } from './constants';
import { TooManyRequestsError } from './errors';
import { requestLimitRepository } from './repository';
import type { LimitedAction } from './types';

export const requestLimitService = {
  /** Call it before the work that costs money or sends an email. */
  async enforce(action: LimitedAction, userId: string): Promise<void> {
    const { maxRequests, periodInMilliseconds } = requestLimits[action];
    const now = new Date();
    const requestCount = await requestLimitRepository.recordRequest({
      counter: `${action}:${userId}`,
      now,
      periodStart: new Date(now.getTime() - periodInMilliseconds),
    });

    if (requestCount === 1) {
      await requestLimitRepository.deleteStartedBefore(
        new Date(now.getTime() - LONGEST_PERIOD_IN_MILLISECONDS),
      );
    }
    if (requestCount > maxRequests) throw new TooManyRequestsError();
  },
};
