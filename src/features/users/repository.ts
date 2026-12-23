import 'server-only';

import { and, desc, eq, isNull, ne, or } from 'drizzle-orm';
import type { Locale } from 'next-intl';

import { users } from '@/features/auth/schema';
import { orders } from '@/features/orders/schema';
import { db } from '@/lib/drizzle';

import type { UserFilters, UserSummary } from './types';

const userSummaryColumns = {
  id: users.id,
  name: users.name,
  email: users.email,
  role: users.role,
  createdAt: users.createdAt,
  updatedAt: users.updatedAt,
};

export const userRepository = {
  findMany({ limit }: UserFilters = {}): Promise<UserSummary[]> {
    const query = db
      .select(userSummaryColumns)
      .from(users)
      .orderBy(desc(users.createdAt))
      .$dynamic();

    return limit ? query.limit(limit) : query;
  },

  count(): Promise<number> {
    return db.$count(users);
  },

  async hasOrders(userId: string): Promise<boolean> {
    const orderCount = await db.$count(orders, eq(orders.userId, userId));
    return orderCount > 0;
  },

  async updateLocale({
    userId,
    locale,
  }: {
    userId: string;
    locale: Locale;
  }): Promise<void> {
    await db
      .update(users)
      .set({ locale })
      .where(
        and(
          eq(users.id, userId),
          or(isNull(users.locale), ne(users.locale, locale)),
        ),
      );
  },
};
