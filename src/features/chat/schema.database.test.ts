import { beforeEach, describe, expect, test, vi } from 'vitest';

import { db } from '@/lib/drizzle';

import { chatUsage } from './schema';

vi.mock('server-only', () => ({}));

const usage = {
  sender: 'visitor:1',
  messageCount: 1,
  periodStartedAt: new Date('2030-01-01T09:00:00Z'),
};

beforeEach(async () => {
  await db.delete(chatUsage);
});

describe('chat_usage table', () => {
  test('has one counter for each sender', async () => {
    await db.insert(chatUsage).values(usage);

    await expect(db.insert(chatUsage).values(usage)).rejects.toMatchObject({
      cause: { constraint_name: 'chat_usage_sender_unique' },
    });
  });

  test('gives each counter its own id', async () => {
    const counters = await db
      .insert(chatUsage)
      .values([usage, { ...usage, sender: 'visitor:2' }])
      .returning();

    expect(new Set(counters.map(({ id }) => id)).size).toBe(2);
  });
});
