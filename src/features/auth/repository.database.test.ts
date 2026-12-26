import { beforeEach, expect, test, vi } from 'vitest';

import { db } from '@/lib/drizzle';
import { createTestUser, resetDatabase } from '@/test/database/test-data';

import { authRepository } from './repository';
import { sessions } from './schema';

vi.mock('server-only', () => ({}));

const MINUTE_MS = 60_000;

beforeEach(async () => {
  await resetDatabase();
});

test('deletes only the sessions that ended', async () => {
  const { id: userId } = await createTestUser('USER');
  const now = Date.now();
  await db.insert(sessions).values(
    [
      { id: 'ended', expiresAt: new Date(now - MINUTE_MS) },
      { id: 'open', expiresAt: new Date(now + MINUTE_MS) },
    ].map((session) => ({
      ...session,
      userId,
      token: session.id,
      updatedAt: new Date(now),
    })),
  );

  expect(await authRepository.deleteExpiredSessions()).toBe(1);
  expect(await db.select({ id: sessions.id }).from(sessions)).toEqual([
    { id: 'open' },
  ]);
});
