import { hashPassword } from 'better-auth/crypto';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';

import { accounts, users } from '@/features/auth/schema';
import { categories } from '@/features/categories/schema';
import { products } from '@/features/products/schema';
import { getFirst } from '@/lib/get-first';
import {
  getTestDatabaseUrl,
  recreateTestDatabase,
} from '@/test/database/test-database';

import { CUSTOMER_PASSWORD, customers, product } from './store';

await recreateTestDatabase();

const client = postgres(getTestDatabaseUrl(), { max: 1 });
const db = drizzle(client);

const category = getFirst(
  await db
    .insert(categories)
    .values({ name: 'Sacred Geometry', description: 'Resin figures' })
    .returning(),
);
await db.insert(products).values({
  ...product,
  description: 'A resin figure for meditation',
  stock: 10,
  categoryId: category.id,
});

const password = await hashPassword(CUSTOMER_PASSWORD);
for (const [id, email] of Object.entries(customers)) {
  await db
    .insert(users)
    .values({ id, email, name: 'Test Customer', emailVerified: true });
  await db.insert(accounts).values({
    id,
    accountId: id,
    providerId: 'credential',
    userId: id,
    password,
  });
}

await client.end();
