import 'server-only';

import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';

import {
  accounts,
  accountsRelations,
  rateLimits,
  sessions,
  sessionsRelations,
  users,
  usersRelations,
  verifications,
} from '@/features/auth/schema';
import { categories } from '@/features/categories/schema';
import { orderItems, orders, returnRequests } from '@/features/orders/schema';
import { products } from '@/features/products/schema';
import { translations } from '@/features/translations/schema';

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error('Missing DATABASE_URL environment variable');
}

const client = postgres(databaseUrl);

export const db = drizzle(client, {
  schema: {
    users,
    usersRelations,
    sessions,
    sessionsRelations,
    accounts,
    accountsRelations,
    verifications,
    rateLimits,
    categories,
    products,
    orders,
    orderItems,
    returnRequests,
    translations,
  },
});
