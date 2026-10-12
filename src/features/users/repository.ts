import 'server-only';

import { and, desc, eq } from 'drizzle-orm';

import { orders } from '@/features/orders/schema';
import { db } from '@/lib/drizzle';

import { users, type UserInsert } from './schema';
import type {
  UserFilters,
  UserSummary,
  UserVerification,
  UserWithPassword,
} from './types';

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

  async findById(id: string): Promise<UserSummary | undefined> {
    const [user] = await db
      .select(userSummaryColumns)
      .from(users)
      .where(eq(users.id, id));
    return user;
  },

  async findByEmail(email: string): Promise<UserSummary | undefined> {
    const [user] = await db
      .select(userSummaryColumns)
      .from(users)
      .where(eq(users.email, email));
    return user;
  },

  async findByEmailAndVerifyToken({
    email,
    verifyToken,
  }: {
    email: string;
    verifyToken: string;
  }): Promise<UserVerification | undefined> {
    const [user] = await db
      .select({ id: users.id, verifyTokenExpiry: users.verifyTokenExpiry })
      .from(users)
      .where(and(eq(users.email, email), eq(users.verifyToken, verifyToken)));
    return user;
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

  async hasOrders(userId: string): Promise<boolean> {
    const orderCount = await db.$count(orders, eq(orders.userId, userId));
    return orderCount > 0;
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
};
