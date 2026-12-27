import { beforeEach, expect, test, vi } from 'vitest';

import { db } from '@/lib/drizzle';

import { requestLimitRepository } from './repository';
import { requestCounts } from './schema';

vi.mock('server-only', () => ({}));

const request = {
  counter: 'payment:user-1',
  now: new Date('2030-01-01T10:00:00Z'),
  periodStart: new Date('2030-01-01T09:00:00Z'),
};

beforeEach(async () => {
  await db.delete(requestCounts);
});

test('requests sent at once are all counted', async () => {
  const counts = await Promise.all(
    Array.from({ length: 10 }, () =>
      requestLimitRepository.recordRequest(request),
    ),
  );

  expect(counts.toSorted((first, second) => first - second)).toEqual([
    1, 2, 3, 4, 5, 6, 7, 8, 9, 10,
  ]);
});

test('each counter has its own count', async () => {
  await requestLimitRepository.recordRequest(request);

  expect(
    await requestLimitRepository.recordRequest({
      ...request,
      counter: 'payment:user-2',
    }),
  ).toBe(1);
});

test('the count starts again only when the period is over', async () => {
  await requestLimitRepository.recordRequest(request);

  expect(
    await requestLimitRepository.recordRequest({
      ...request,
      now: new Date('2030-01-01T10:59:00Z'),
      periodStart: new Date('2030-01-01T09:59:00Z'),
    }),
  ).toBe(2);
  expect(
    await requestLimitRepository.recordRequest({
      ...request,
      now: new Date('2030-01-01T11:01:00Z'),
      periodStart: new Date('2030-01-01T10:01:00Z'),
    }),
  ).toBe(1);
});

test('only the chosen counters start again', async () => {
  await requestLimitRepository.recordRequest(request);
  await requestLimitRepository.recordRequest({
    ...request,
    counter: 'payment:user-2',
  });

  await requestLimitRepository.deleteCounters([request.counter]);

  const remaining = await db.select().from(requestCounts);
  expect(remaining.map(({ counter }) => counter)).toEqual(['payment:user-2']);
});

test('only old counters are deleted', async () => {
  await requestLimitRepository.recordRequest(request);
  await requestLimitRepository.recordRequest({
    ...request,
    counter: 'payment:old',
    now: new Date('2029-12-30T10:00:00Z'),
  });

  await requestLimitRepository.deleteStartedBefore(request.periodStart);

  const remaining = await db.select().from(requestCounts);
  expect(remaining.map(({ counter }) => counter)).toEqual(['payment:user-1']);
});
