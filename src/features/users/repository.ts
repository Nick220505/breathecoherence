import 'server-only';

import { desc, eq, and } from 'drizzle-orm';
import { db } from '@/lib/drizzle';
import { orders } from '@/features/orders/schema';
import { users, type UserInsert } from './schema';
import type { UserSummary, UserVerification, UserWithPassword } from './types';

const userSummaryColumns = {
  id: users.id,
  name: users.name,
  email: users.email,
  role: users.role,
  createdAt: users.createdAt,
  updatedAt: users.updatedAt,
};

export const userRepository = {
  findMany(): Promise<UserSummary[]> {
    return db
      .select(userSummaryColumns)
      .from(users)
      .orderBy(desc(users.createdAt));
  },

  async count(): Promise<number> {
    return db.$count(users);
  },

  async hasOrders(userId: string): Promise<boolean> {
    const count = await db.$count(orders, eq(orders.userId, userId));
    return count > 0;
  },

  async findByEmail(email: string): Promise<UserSummary | undefined> {
    const [user] = await db
      .select(userSummaryColumns)
      .from(users)
      .where(eq(users.email, email));
    return user;
  },

  async findById(id: string): Promise<UserSummary | undefined> {
    const [user] = await db
      .select(userSummaryColumns)
      .from(users)
      .where(eq(users.id, id));
    return user;
  },

  async findByEmailAndVerifyToken(
    email: string,
    verifyToken: string,
  ): Promise<UserVerification | undefined> {
    const [user] = await db
      .select({ id: users.id, verifyTokenExpiry: users.verifyTokenExpiry })
      .from(users)
      .where(and(eq(users.email, email), eq(users.verifyToken, verifyToken)));
    return user;
  },

  async create(data: UserInsert): Promise<UserSummary> {
    const [created] = await db
      .insert(users)
      .values(data)
      .returning(userSummaryColumns);
    return created;
  },

  async update(
    id: string,
    data: Partial<UserInsert>,
  ): Promise<UserSummary | undefined> {
    const [updated] = await db
      .update(users)
      .set(data)
      .where(eq(users.id, id))
      .returning(userSummaryColumns);
    return updated;
  },

  async delete(id: string): Promise<UserSummary | undefined> {
    const [deleted] = await db
      .delete(users)
      .where(eq(users.id, id))
      .returning(userSummaryColumns);
    return deleted;
  },

  async findByEmailWithPassword(
    email: string,
  ): Promise<UserWithPassword | undefined> {
    const [user] = await db
      .select({
        ...userSummaryColumns,
        password: users.password,
        emailVerified: users.emailVerified,
      })
      .from(users)
      .where(eq(users.email, email));
    return user;
  },
};
