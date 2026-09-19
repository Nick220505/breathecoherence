import { beforeEach } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { createRequire } from 'node:module';
import { sql } from 'drizzle-orm';

const require = createRequire(import.meta.url);
const { pushSchema } =
  require('drizzle-kit/api') as typeof import('drizzle-kit/api');

import { categories } from '@/features/categories/schema';
import { orderItems, orders } from '@/features/orders/schema';
import { products } from '@/features/products/schema';
import { translations } from '@/features/translations/schema';
import { users } from '@/features/users/schema';
import { setTestDb } from '@/lib/drizzle.test';

const schema = {
  users,
  categories,
  products,
  orders,
  orderItems,
  translations,
};

beforeEach(async () => {
  const client = new PGlite();
  const testDb = drizzle(client, { schema });

  await testDb.execute(sql`CREATE TYPE "role" AS ENUM ('USER', 'ADMIN')`);
  await testDb.execute(
    sql`CREATE TYPE "order_status" AS ENUM ('PENDING', 'PAID', 'SHIPPED')`,
  );

  try {
    const { apply } = await pushSchema(schema, testDb as unknown as never);
    await apply();
  } catch (error) {
    console.log('Schema push error (expected for subsequent runs):', error);
  }

  setTestDb(testDb);
});
