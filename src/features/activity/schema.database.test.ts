import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { users } from '@/features/auth/schema';
import { db } from '@/lib/drizzle';
import { createTestUser, resetDatabase } from '@/test/database/test-data';

import { activityLogs } from './schema';

vi.mock('server-only', () => ({}));

const recordDeletedProduct = async (staffId: string) => {
  const [activity] = await db
    .insert(activityLogs)
    .values({
      action: 'PRODUCT_DELETED',
      staffId,
      staffName: 'Test Person',
      entityId: 'product-1',
    })
    .returning();
  return activity;
};

beforeEach(resetDatabase);

describe('activity_logs table', () => {
  test('gives each record its own id and the current date', async () => {
    const { id: staffId } = await createTestUser('EMPLOYEE');

    const first = await recordDeletedProduct(staffId);
    const second = await recordDeletedProduct(staffId);

    expect(first.id).not.toBe(second.id);
    expect(first.createdAt).toBeInstanceOf(Date);
    expect(first).toMatchObject({
      entityName: null,
      previousValue: null,
      newValue: null,
    });
  });

  test('keeps the record and the name after the person is deleted', async () => {
    const { id: staffId } = await createTestUser('EMPLOYEE');
    await recordDeletedProduct(staffId);

    await db.delete(users).where(eq(users.id, staffId));

    expect(await db.select().from(activityLogs)).toMatchObject([
      { staffId: null, staffName: 'Test Person' },
    ]);
  });
});
