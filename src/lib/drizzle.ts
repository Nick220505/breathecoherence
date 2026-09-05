import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';

import { categories } from '@/features/category/schema';
import { orderItems, orders } from '@/features/order/schema';
import { products } from '@/features/product/schema';
import { translations } from '@/features/translation/schema';
import { users } from '@/features/user/schema';

const client = postgres(process.env.DATABASE_URL!);

export const db = drizzle(client, {
  schema: {
    users,
    categories,
    products,
    orders,
    orderItems,
    translations,
  },
});
