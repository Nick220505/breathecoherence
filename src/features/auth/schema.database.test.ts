import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { db } from '@/lib/drizzle';
import { createTestUser, resetDatabase } from '@/test/database/test-data';

import { accounts, rateLimits, sessions, twoFactors, users } from './schema';

vi.mock('server-only', () => ({}));

const EXPIRES_AT = new Date('2030-01-01T00:00:00Z');

const createSession = (userId: string, token: string) =>
  db.insert(sessions).values({
    id: `session-${token}-${userId}`,
    token,
    userId,
    expiresAt: EXPIRES_AT,
  });

const violation = (constraint: string) => ({
  cause: { constraint_name: constraint },
});

beforeEach(async () => {
  await resetDatabase();
  await db.delete(rateLimits);
});

describe('users table', () => {
  test('creates customers who still have to confirm their email', async () => {
    const [user] = await db
      .insert(users)
      .values({ id: 'user-1', name: 'Ana', email: 'ana@example.com' })
      .returning();

    expect(user).toMatchObject({
      role: 'USER',
      emailVerified: false,
      banned: false,
      twoFactorEnabled: false,
      locale: null,
    });
  });

  test('has one account for each email', async () => {
    const { email } = await createTestUser('USER');

    await expect(
      db.insert(users).values({ id: 'user-2', name: 'Ana', email }),
    ).rejects.toMatchObject(violation('users_email_unique'));
  });

  test('saves when a person was changed for the last time', async () => {
    const past = new Date('2020-01-01T00:00:00Z');
    const { id } = await createTestUser('USER');
    await db.update(users).set({ updatedAt: past }).where(eq(users.id, id));

    const [updated] = await db
      .update(users)
      .set({ name: 'New name' })
      .where(eq(users.id, id))
      .returning();

    expect(updated.updatedAt.getTime()).toBeGreaterThan(past.getTime());
  });
});

describe('the data of a person', () => {
  test('no two sessions share a token', async () => {
    const { id: firstId } = await createTestUser('USER');
    const { id: secondId } = await createTestUser('USER');
    await createSession(firstId, 'token-1');

    await expect(createSession(secondId, 'token-1')).rejects.toMatchObject(
      violation('sessions_token_unique'),
    );
  });

  test('disappears with that person and nobody else', async () => {
    const { id: leavingId } = await createTestUser('ADMIN');
    const { id: stayingId } = await createTestUser('ADMIN');
    for (const userId of [leavingId, stayingId]) {
      await createSession(userId, userId);
      await db.insert(accounts).values({
        id: userId,
        accountId: userId,
        providerId: 'credential',
        userId,
      });
      await db.insert(twoFactors).values({
        id: userId,
        secret: 'secret',
        backupCodes: 'codes',
        userId,
      });
    }

    await db.delete(users).where(eq(users.id, leavingId));

    for (const table of [sessions, accounts, twoFactors])
      expect(await db.select({ userId: table.userId }).from(table)).toEqual([
        { userId: stayingId },
      ]);
  });
});

test('the time of a request keeps its milliseconds', async () => {
  const lastRequest = Date.parse('2030-01-01T00:00:00.123Z');
  const limit = { id: 'limit-1', key: 'visitor-1', count: 1, lastRequest };

  await db.insert(rateLimits).values(limit);

  expect(await db.select().from(rateLimits)).toEqual([limit]);
  await expect(
    db.insert(rateLimits).values({ ...limit, id: 'limit-2' }),
  ).rejects.toMatchObject(violation('rate_limits_key_unique'));
});

test('a person can be read with the sessions, accounts and second step', async () => {
  const { id } = await createTestUser('ADMIN');
  await createSession(id, 'token-1');

  const user = await db.query.users.findFirst({
    where: eq(users.id, id),
    with: { sessions: true, accounts: true, twoFactors: true },
  });
  const session = await db.query.sessions.findFirst({ with: { user: true } });

  expect(user).toMatchObject({
    sessions: [{ token: 'token-1' }],
    accounts: [],
    twoFactors: [],
  });
  expect(session?.user.id).toBe(id);
});
