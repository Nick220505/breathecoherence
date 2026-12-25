import { sql } from 'drizzle-orm';

import { activityLogs } from '@/features/activity/schema';
import { users, type User } from '@/features/auth/schema';
import { categories } from '@/features/categories/schema';
import type { Order } from '@/features/orders/schema';
import type {
  CreateOrderItem,
  OrderInsertInput,
} from '@/features/orders/types';
import {
  products,
  type Product,
  type ProductInsert,
} from '@/features/products/schema';
import { db } from '@/lib/drizzle';
import { getFirst } from '@/lib/get-first';

export async function resetDatabase(): Promise<void> {
  await db.execute(
    sql`truncate table ${activityLogs}, ${users}, ${categories}, ${products} restart identity cascade`,
  );
}

export async function createTestUser(role: User['role']): Promise<User> {
  const id = crypto.randomUUID();
  const createdUsers = await db
    .insert(users)
    .values({ id, name: 'Test Person', email: `${id}@example.com`, role })
    .returning();
  return getFirst(createdUsers);
}

export async function createTestProduct(
  overrides: Partial<ProductInsert> = {},
): Promise<Product> {
  const category = getFirst(
    await db
      .insert(categories)
      .values({ name: crypto.randomUUID(), description: 'Test category' })
      .returning(),
  );
  const createdProducts = await db
    .insert(products)
    .values({
      name: crypto.randomUUID(),
      description: 'Test product',
      priceCents: 2_500,
      stock: 10,
      categoryId: category.id,
      ...overrides,
    })
    .returning();
  return getFirst(createdProducts);
}

export function buildTestOrderItem(
  overrides: Partial<CreateOrderItem> = {},
): CreateOrderItem {
  return {
    productId: null,
    productName: 'Test product',
    productDescription: null,
    productImageBase64: null,
    customBlendEssenceIds: null,
    base: null,
    quantity: 1,
    priceCents: 2_500,
    ...overrides,
  };
}

export function buildTestOrder(
  overrides: Pick<OrderInsertInput, 'userId' | 'items'> &
    Partial<OrderInsertInput>,
): OrderInsertInput {
  return {
    paymentMethod: 'CARD',
    totalCents: 2_650,
    customerName: 'Test Person',
    customerEmail: 'customer@example.com',
    shippingAddress: '1 Test Street',
    shippingCity: 'Miami',
    shippingState: 'FL',
    shippingZipCode: '33101',
    notes: null,
    reservedUntil: null,
    ...overrides,
  };
}

export function requireOrder(
  order: Order | 'too-many-reservations' | undefined,
): Order {
  if (!order || order === 'too-many-reservations')
    throw new Error('The test order was not created');
  return order;
}
