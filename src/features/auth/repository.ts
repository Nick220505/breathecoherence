import 'server-only';

import { eq, lt } from 'drizzle-orm';

import { db } from '@/lib/drizzle';

import { sessions } from './schema';

export const authRepository = {
  async confirmSession(id: string): Promise<void> {
    await db
      .update(sessions)
      .set({ createdAt: new Date() })
      .where(eq(sessions.id, id));
  },

  async deleteExpiredSessions(): Promise<number> {
    const deletedSessions = await db
      .delete(sessions)
      .where(lt(sessions.expiresAt, new Date()))
      .returning({ id: sessions.id });
    return deletedSessions.length;
  },
};
