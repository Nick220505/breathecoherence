import { beforeEach, expect, test, vi } from 'vitest';

import { db } from '@/lib/drizzle';

import { jobRepository } from './repository';
import { scheduledJobs } from './schema';

vi.mock('server-only', () => ({}));

const EARLIER = new Date('2026-12-01T08:00:00Z');

beforeEach(async () => {
  await db.delete(scheduledJobs);
});

test('records every run of a job in the same row', async () => {
  await db
    .insert(scheduledJobs)
    .values({ name: 'expired-sessions', lastFinishedAt: EARLIER });

  await jobRepository.recordFinish('expired-sessions');
  await jobRepository.recordFinish('order-confirmations');

  const jobs = await jobRepository.findAll();
  expect(jobs.map(({ name }) => name).sort()).toEqual([
    'expired-sessions',
    'order-confirmations',
  ]);
  for (const { lastFinishedAt } of jobs)
    expect(lastFinishedAt.getTime()).toBeGreaterThan(EARLIER.getTime());
});

test('starting to watch a job keeps the date of one that already ran', async () => {
  await db
    .insert(scheduledJobs)
    .values({ name: 'expired-sessions', lastFinishedAt: EARLIER });

  await jobRepository.startWatching([
    'expired-sessions',
    'order-confirmations',
  ]);

  const jobs = await jobRepository.findAll();
  expect(jobs).toHaveLength(2);
  expect(
    jobs.find(({ name }) => name === 'expired-sessions')?.lastFinishedAt,
  ).toEqual(EARLIER);
});
