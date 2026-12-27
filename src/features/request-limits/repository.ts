import 'server-only';

import { inArray, lt, sql } from 'drizzle-orm';

import { db } from '@/lib/drizzle';

import { requestCounts } from './schema';
import type { RequestCountEntry } from './types';

export const requestLimitRepository = {
  async recordRequest({
    counter,
    now,
    periodStart,
  }: RequestCountEntry): Promise<number> {
    const isPeriodOver = lt(requestCounts.periodStartedAt, periodStart);
    const [{ requestCount }] = await db
      .insert(requestCounts)
      .values({ counter, requestCount: 1, periodStartedAt: now })
      .onConflictDoUpdate({
        target: requestCounts.counter,
        set: {
          requestCount: sql`case when ${isPeriodOver} then 1 else ${requestCounts.requestCount} + 1 end`,
          periodStartedAt: sql`case when ${isPeriodOver} then excluded.period_started_at else ${requestCounts.periodStartedAt} end`,
          updatedAt: now,
        },
      })
      .returning({ requestCount: requestCounts.requestCount });
    return requestCount;
  },

  async deleteCounters(counters: string[]): Promise<void> {
    await db
      .delete(requestCounts)
      .where(inArray(requestCounts.counter, counters));
  },

  async deleteStartedBefore(date: Date): Promise<void> {
    await db
      .delete(requestCounts)
      .where(lt(requestCounts.periodStartedAt, date));
  },
};
