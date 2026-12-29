import 'server-only';

import { db } from '@/lib/drizzle';

import { scheduledJobs, type ScheduledJob } from './schema';
import type { JobName } from './types';

export const jobRepository = {
  findAll(): Promise<ScheduledJob[]> {
    return db.select().from(scheduledJobs);
  },

  /** A job that never ran is watched from now on. */
  async startWatching(names: JobName[]): Promise<void> {
    const lastFinishedAt = new Date();
    await db
      .insert(scheduledJobs)
      .values(names.map((name) => ({ name, lastFinishedAt })))
      .onConflictDoNothing({ target: scheduledJobs.name });
  },

  async recordFinish(name: JobName): Promise<void> {
    const now = new Date();
    await db
      .insert(scheduledJobs)
      .values({ name, lastFinishedAt: now })
      .onConflictDoUpdate({
        target: scheduledJobs.name,
        set: { lastFinishedAt: now, updatedAt: now },
      });
  },
};
