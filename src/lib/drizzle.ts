import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';

import { categories } from '@/features/categories/schema';
import { orderItems, orders, returnRequests } from '@/features/orders/schema';
import { products } from '@/features/products/schema';
import { translations } from '@/features/translations/schema';
import { users } from '@/features/users/schema';

const client = postgres(process.env.DATABASE_URL!);

export const db = drizzle(client, {
  schema: {
    users,
    categories,
    products,
    orders,
    orderItems,
    returnRequests,
    translations,
  },
});
