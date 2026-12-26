import 'server-only';

import { lt } from 'drizzle-orm';

import { db } from '@/lib/drizzle';

import { sessions } from './schema';

export const authRepository = {
  async deleteExpiredSessions(): Promise<number> {
    const deletedSessions = await db
      .delete(sessions)
      .where(lt(sessions.expiresAt, new Date()))
      .returning({ id: sessions.id });
    return deletedSessions.length;
  },
};
