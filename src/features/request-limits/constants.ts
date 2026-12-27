import type { RequestLimit } from './types';

const HOUR_IN_MILLISECONDS = 60 * 60 * 1_000;
export const LONGEST_PERIOD_IN_MILLISECONDS = 24 * HOUR_IN_MILLISECONDS;

export const requestLimits = {
  'tax-calculation': {
    maxRequests: 60,
    periodInMilliseconds: HOUR_IN_MILLISECONDS,
  },
  payment: { maxRequests: 20, periodInMilliseconds: HOUR_IN_MILLISECONDS },
  'appointment-change': {
    maxRequests: 20,
    periodInMilliseconds: LONGEST_PERIOD_IN_MILLISECONDS,
  },
} as const satisfies Record<string, RequestLimit>;
