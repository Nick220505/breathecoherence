import type { requestLimits } from './constants';

export interface RequestLimit {
  maxRequests: number;
  periodInMilliseconds: number;
}

export type LimitedAction = keyof typeof requestLimits;

export interface RequestCountEntry {
  counter: string;
  now: Date;
  periodStart: Date;
}
