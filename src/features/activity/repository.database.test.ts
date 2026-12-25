import { eq } from 'drizzle-orm';
import { beforeEach, expect, test, vi } from 'vitest';

import { users } from '@/features/auth/schema';
import { db } from '@/lib/drizzle';
import { createTestUser, resetDatabase } from '@/test/database/test-data';

import { activityRepository } from './repository';

vi.mock('server-only', () => ({}));

beforeEach(resetDatabase);

test('keeps the name of the person after the account is deleted', async () => {
  const staff = await createTestUser('EMPLOYEE');
  await activityRepository.create([
    {
      action: 'PRODUCT_PRICE_CHANGED',
      staffId: staff.id,
      entityId: 'product-1',
      entityName: 'Seed of Life',
      previousValue: 2_000,
      newValue: 2_500,
    },
    {
      action: 'PRODUCT_STOCK_CHANGED',
      staffId: staff.id,
      entityId: 'product-1',
      entityName: 'Seed of Life',
      previousValue: 3,
      newValue: 0,
    },
  ]);

  await db.delete(users).where(eq(users.id, staff.id));

  const entries = await activityRepository.findMany({ limit: 50, offset: 0 });
  expect(await activityRepository.count()).toBe(2);
  expect(entries).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        staffId: null,
        staffName: staff.name,
        previousValue: '2000',
        newValue: '2500',
      }),
      expect.objectContaining({ previousValue: '3', newValue: '0' }),
    ]),
  );
});
