import type { RequestLimit } from './types';

const MINUTE_IN_MILLISECONDS = 60 * 1_000;
const HOUR_IN_MILLISECONDS = 60 * MINUTE_IN_MILLISECONDS;
export const LONGEST_PERIOD_IN_MILLISECONDS = 24 * HOUR_IN_MILLISECONDS;

export const requestLimits = {
  'tax-calculation': [
    { maxRequests: 60, periodInMilliseconds: HOUR_IN_MILLISECONDS },
  ],
  payment: [{ maxRequests: 20, periodInMilliseconds: HOUR_IN_MILLISECONDS }],
  'appointment-change': [
    { maxRequests: 20, periodInMilliseconds: LONGEST_PERIOD_IN_MILLISECONDS },
  ],
  'sign-in': [
    { maxRequests: 10, periodInMilliseconds: 15 * MINUTE_IN_MILLISECONDS },
    { maxRequests: 50, periodInMilliseconds: LONGEST_PERIOD_IN_MILLISECONDS },
  ],
  'code-email': [
    { maxRequests: 5, periodInMilliseconds: HOUR_IN_MILLISECONDS },
    { maxRequests: 15, periodInMilliseconds: LONGEST_PERIOD_IN_MILLISECONDS },
  ],
} as const satisfies Record<string, RequestLimit[]>;
