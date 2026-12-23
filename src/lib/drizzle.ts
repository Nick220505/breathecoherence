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
import {
  orderItems,
  orders,
  returnRequestItems,
  returnRequests,
} from '@/features/orders/schema';
import { products } from '@/features/products/schema';
import { translations } from '@/features/translations/schema';

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error('Missing DATABASE_URL environment variable');
}

const IDLE_TIMEOUT_SECONDS = 20;
const MAX_LIFETIME_SECONDS = 30 * 60;

const client = postgres(databaseUrl, {
  idle_timeout: IDLE_TIMEOUT_SECONDS,
  max_lifetime: MAX_LIFETIME_SECONDS,
});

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
    returnRequestItems,
    translations,
  },
});
