import type { LimitedAction, RequestLimit } from './types';

export function getCounter(
  action: LimitedAction,
  requester: string,
  { periodInMilliseconds }: RequestLimit,
): string {
  return `${action}:${periodInMilliseconds}:${requester}`;
}
