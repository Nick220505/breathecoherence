import { beforeEach, expect, test, vi } from 'vitest';

import { db } from '@/lib/drizzle';

import { chatRepository } from './repository';
import { chatUsage } from './schema';

vi.mock('server-only', () => ({}));

const periodStart = new Date('2030-01-01T09:00:00Z');
const now = new Date('2030-01-01T10:00:00Z');
const message = { sender: 'visitor:1', now, periodStart };

beforeEach(async () => {
  await db.delete(chatUsage);
});

test('messages sent at once are all counted', async () => {
  const counts = await Promise.all(
    Array.from({ length: 10 }, () => chatRepository.recordMessage(message)),
  );

  expect(counts.toSorted((first, second) => first - second)).toEqual([
    1, 2, 3, 4, 5, 6, 7, 8, 9, 10,
  ]);
});

test('each sender has its own count', async () => {
  await chatRepository.recordMessage(message);

  expect(
    await chatRepository.recordMessage({ ...message, sender: 'visitor:2' }),
  ).toBe(1);
});

test('the count starts again only when the period is over', async () => {
  await chatRepository.recordMessage(message);
  const minutesLater = {
    ...message,
    now: new Date('2030-01-01T10:59:00Z'),
    periodStart: new Date('2030-01-01T09:59:00Z'),
  };
  expect(await chatRepository.recordMessage(minutesLater)).toBe(2);

  const nextHour = {
    ...message,
    now: new Date('2030-01-01T11:01:00Z'),
    periodStart: new Date('2030-01-01T10:01:00Z'),
  };
  expect(await chatRepository.recordMessage(nextHour)).toBe(1);
  expect(await chatRepository.recordMessage(nextHour)).toBe(2);
});

test('only old counters are deleted', async () => {
  await chatRepository.recordMessage(message);
  await chatRepository.recordMessage({
    ...message,
    sender: 'visitor:old',
    now: new Date('2029-12-30T10:00:00Z'),
  });

  await chatRepository.deleteUsageBefore(periodStart);

  const remaining = await db.select().from(chatUsage);
  expect(remaining.map(({ sender }) => sender)).toEqual(['visitor:1']);
});
