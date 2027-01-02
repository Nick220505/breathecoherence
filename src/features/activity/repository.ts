import 'server-only';

import { desc, eq, getTableColumns, sql } from 'drizzle-orm';

import { users } from '@/features/auth/schema';
import { db } from '@/lib/drizzle';
import type { PageRange } from '@/lib/pagination';

import { activityLogs, type ActivityLog } from './schema';
import type { ActivityEntry } from './types';

export const activityRepository = {
  findMany({
    limit,
    offset,
  }: Pick<PageRange, 'limit' | 'offset'>): Promise<ActivityLog[]> {
    return db
      .select({
        ...getTableColumns(activityLogs),
        entityName: sql<
          string | null
        >`coalesce(${activityLogs.entityName}, ${users.name})`,
      })
      .from(activityLogs)
      .leftJoin(users, eq(users.id, activityLogs.entityId))
      .orderBy(desc(activityLogs.createdAt), desc(activityLogs.id))
      .limit(limit)
      .offset(offset);
  },

  count(): Promise<number> {
    return db.$count(activityLogs);
  },

  async create(entries: ActivityEntry[]): Promise<void> {
    await db.insert(activityLogs).values(
      entries.map(({ previousValue, newValue, ...entry }) => ({
        ...entry,
        staffName: sql`(${db
          .select({ name: users.name })
          .from(users)
          .where(eq(users.id, entry.staffId))})`,
        previousValue: previousValue?.toString(),
        newValue: newValue?.toString(),
      })),
    );
  },
};
