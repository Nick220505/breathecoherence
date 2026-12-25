import 'server-only';

import { lt, sql } from 'drizzle-orm';

import { db } from '@/lib/drizzle';
import { getFirst } from '@/lib/get-first';

import { chatUsage } from './schema';
import type { ChatUsageEntry } from './types';

export const chatRepository = {
  async recordMessage({
    sender,
    now,
    periodStart,
  }: ChatUsageEntry): Promise<number> {
    const isPeriodOver = lt(chatUsage.periodStartedAt, periodStart);
    const usage = await db
      .insert(chatUsage)
      .values({ sender, messageCount: 1, periodStartedAt: now })
      .onConflictDoUpdate({
        target: chatUsage.sender,
        set: {
          messageCount: sql`case when ${isPeriodOver} then 1 else ${chatUsage.messageCount} + 1 end`,
          periodStartedAt: sql`case when ${isPeriodOver} then excluded.period_started_at else ${chatUsage.periodStartedAt} end`,
          updatedAt: now,
        },
      })
      .returning({ messageCount: chatUsage.messageCount });
    return getFirst(usage).messageCount;
  },

  async deleteUsageBefore(date: Date): Promise<void> {
    await db.delete(chatUsage).where(lt(chatUsage.periodStartedAt, date));
  },
};
