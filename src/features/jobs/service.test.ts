import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { reportError } from '@/lib/error-alerts';

import { JOB_MAX_HOURS } from './constants';
import { jobRepository } from './repository';
import { jobService } from './service';

vi.mock('server-only', () => ({}));
vi.mock('@/lib/error-alerts', () => ({ reportError: vi.fn() }));
vi.mock('./repository', () => ({
  jobRepository: {
    findAll: vi.fn(),
    startWatching: vi.fn(),
    recordFinish: vi.fn(),
  },
}));

const NOW = new Date('2027-01-04T12:00:00Z');
const jobNames = Object.keys(JOB_MAX_HOURS);

const mockJobs = (hoursAgo: Record<string, number> = {}) => {
  vi.mocked(jobRepository.findAll).mockResolvedValue(
    [...new Set([...jobNames, ...Object.keys(hoursAgo)])].map((name) => ({
      name,
      lastFinishedAt: new Date(
        NOW.getTime() - (hoursAgo[name] ?? 1) * 60 * 60 * 1_000,
      ),
      createdAt: NOW,
      updatedAt: NOW,
    })),
  );
};

beforeEach(() => {
  vi.useFakeTimers({ now: NOW });
  vi.stubEnv('VERCEL_ENV', 'production');
  mockJobs();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

describe('jobService.reportMissedJobs', () => {
  test('says nothing when every job ran on time', async () => {
    mockJobs({ 'expired-sessions': 26, 'order-confirmations': 17 });

    await jobService.reportMissedJobs();

    expect(reportError).not.toHaveBeenCalled();
    expect(jobRepository.startWatching).not.toHaveBeenCalled();
  });

  test('reports only the jobs that are late', async () => {
    mockJobs({ 'expired-sessions': 25, 'order-confirmations': 18 });

    await jobService.reportMissedJobs();

    expect(reportError).toHaveBeenCalledExactlyOnceWith(
      'The scheduled job order-confirmations did not run on time',
      new Error('It last finished on 2027-01-03T18:00:00.000Z'),
    );
  });

  test('ignores a job that no longer exists', async () => {
    mockJobs({ 'old-job': 1_000 });

    await jobService.reportMissedJobs();

    expect(reportError).not.toHaveBeenCalled();
  });

  test('starts to watch the jobs that never ran', async () => {
    vi.mocked(jobRepository.findAll).mockResolvedValue([]);

    await jobService.reportMissedJobs();

    expect(jobRepository.startWatching).toHaveBeenCalledWith(jobNames);
    expect(reportError).not.toHaveBeenCalled();
  });

  test('checks nothing outside production', async () => {
    vi.stubEnv('VERCEL_ENV', 'preview');

    await jobService.reportMissedJobs();

    expect(jobRepository.findAll).not.toHaveBeenCalled();
  });
});

describe('jobService.run', () => {
  test('records a job that finished and answers what it did', async () => {
    const answer = await jobService.run('expired-sessions', () =>
      Promise.resolve({ deletedSessions: 2 }),
    );

    expect(answer).toEqual({ deletedSessions: 2 });
    expect(jobRepository.recordFinish).toHaveBeenCalledWith('expired-sessions');
  });

  test('does not record a job that failed', async () => {
    await expect(
      jobService.run('expired-sessions', () =>
        Promise.reject(new Error('Database down')),
      ),
    ).rejects.toThrow('Database down');

    expect(jobRepository.recordFinish).not.toHaveBeenCalled();
  });

  test('a problem with the records does not stop the job', async () => {
    vi.mocked(jobRepository.findAll).mockRejectedValue(new Error('No table'));
    vi.mocked(jobRepository.recordFinish).mockRejectedValue(
      new Error('No table'),
    );

    const answer = await jobService.run('expired-sessions', () =>
      Promise.resolve('done'),
    );

    expect(answer).toBe('done');
    expect(reportError).toHaveBeenCalledTimes(2);
  });
});
