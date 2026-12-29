import 'server-only';

import { reportError } from '@/lib/error-alerts';

import { JOB_MAX_HOURS } from './constants';
import { jobRepository } from './repository';
import type { JobName } from './types';

const HOUR_IN_MILLISECONDS = 60 * 60 * 1_000;

const jobNames = Object.keys(JOB_MAX_HOURS).filter(
  (name): name is JobName => name in JOB_MAX_HOURS,
);

const checkJobs = async (): Promise<void> => {
  const jobs = await jobRepository.findAll();

  for (const { name, lastFinishedAt } of jobs) {
    const watchedName = jobNames.find((jobName) => jobName === name);
    if (!watchedName) continue;

    const waitedHours =
      (Date.now() - lastFinishedAt.getTime()) / HOUR_IN_MILLISECONDS;
    if (waitedHours <= JOB_MAX_HOURS[watchedName]) continue;

    reportError(
      `The scheduled job ${name} did not run on time`,
      new Error(`It last finished on ${lastFinishedAt.toISOString()}`),
    );
  }

  const newNames = jobNames.filter(
    (jobName) => !jobs.some(({ name }) => name === jobName),
  );
  if (newNames.length > 0) await jobRepository.startWatching(newNames);
};

export const jobService = {
  /** Vercel runs the jobs only in production, and it does not repeat a lost run. */
  async reportMissedJobs(): Promise<void> {
    if (process.env.VERCEL_ENV !== 'production') return;

    try {
      await checkJobs();
    } catch (error) {
      reportError('Error checking the scheduled jobs:', error);
    }
  },

  /** Every job also looks for the others, and for its own earlier run. */
  async run<Result>(
    name: JobName,
    job: () => Promise<Result>,
  ): Promise<Result> {
    await this.reportMissedJobs();
    const runResult = await job();

    try {
      await jobRepository.recordFinish(name);
    } catch (error) {
      reportError('Error recording a scheduled job:', error);
    }
    return runResult;
  },
};
