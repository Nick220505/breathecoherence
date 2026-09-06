import 'server-only';

import { eq, sql, and } from 'drizzle-orm';
import { db } from '@/lib/drizzle';
import { orders } from '@/features/orders/schema';
import { users, type User, type UserInsert } from './schema';
import type { UserWithPassword } from './types';

export const userRepository = {
  findMany(): Promise<User[]> {
    return db
      .select()
      .from(users)
      .orderBy(sql`${users.createdAt} desc`);
  },

  async count(): Promise<number> {
    return db.$count(users);
  },

  async hasOrders(userId: string): Promise<boolean> {
    const count = await db.$count(orders, eq(orders.userId, userId));
    return count > 0;
  },

  async findByEmail(email: string): Promise<User | null> {
    const [user] = await db.select().from(users).where(eq(users.email, email));
    return user;
  },

  async findById(id: string): Promise<User | null> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  },

  async findByEmailAndVerifyToken(
    email: string,
    verifyToken: string,
  ): Promise<User | null> {
    const [user] = await db
      .select()
      .from(users)
      .where(and(eq(users.email, email), eq(users.verifyToken!, verifyToken)));
    return user;
  },

  async create(data: UserInsert): Promise<User> {
    const [created] = await db.insert(users).values(data).returning();
    return created;
  },

  async update(id: string, data: Partial<UserInsert>): Promise<User> {
    const [updated] = await db
      .update(users)
      .set(data)
      .where(eq(users.id, id))
      .returning();
    return updated;
  },

  async delete(id: string): Promise<User> {
    const [deleted] = await db
      .delete(users)
      .where(eq(users.id, id))
      .returning();
    return deleted;
  },

  async findByEmailWithPassword(
    email: string,
  ): Promise<UserWithPassword | null> {
    const [user] = await db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        password: users.password,
        role: users.role,
        emailVerified: users.emailVerified,
        verifyToken: users.verifyToken,
        verifyTokenExpiry: users.verifyTokenExpiry,
        createdAt: users.createdAt,
        updatedAt: users.updatedAt,
      })
      .from(users)
      .where(eq(users.email, email));
    return user;
  },
};
