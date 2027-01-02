import 'server-only';

import { LONGEST_PERIOD_IN_MILLISECONDS, requestLimits } from './constants';
import { getCounter } from './counters';
import { TooManyRequestsError } from './errors';
import { requestLimitRepository } from './repository';
import type { LimitedAction } from './types';

export const requestLimitService = {
  /** Call it before the work that costs money or sends an email. */
  async enforce(action: LimitedAction, requester: string): Promise<void> {
    const now = new Date();

    for (const limit of requestLimits[action]) {
      const requestCount = await requestLimitRepository.recordRequest({
        counter: getCounter(action, requester, limit),
        now,
        periodStart: new Date(now.getTime() - limit.periodInMilliseconds),
      });

      if (requestCount === 1) {
        await requestLimitRepository.deleteStartedBefore(
          new Date(now.getTime() - LONGEST_PERIOD_IN_MILLISECONDS),
        );
      }
      if (requestCount > limit.maxRequests) throw new TooManyRequestsError();
    }
  },

  async reset(action: LimitedAction, requester: string): Promise<void> {
    await requestLimitRepository.deleteCounters(
      requestLimits[action].map((limit) =>
        getCounter(action, requester, limit),
      ),
    );
  },
};
