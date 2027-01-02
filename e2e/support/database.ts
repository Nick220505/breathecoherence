import { hashPassword } from 'better-auth/crypto';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';

import {
  therapeuticAppointments,
  therapistSchedules,
  type TherapeuticAppointmentInsert,
} from '@/features/appointments/schema';
import { accounts, sessions, users, type User } from '@/features/auth/schema';
import {
  orderItems,
  orders,
  type Order,
  type OrderItem,
} from '@/features/orders/schema';
import { payments, type PaymentInsert } from '@/features/payments/schema';
import { requestLimits } from '@/features/request-limits/constants';
import { getCounter } from '@/features/request-limits/counters';
import { requestCounts } from '@/features/request-limits/schema';
import type { LimitedAction } from '@/features/request-limits/types';
import { getTestDatabaseUrl } from '@/test/database/test-database';

import { PASSWORD } from './users';

const client = postgres(getTestDatabaseUrl(), { max: 2, idle_timeout: 1 });

/** The database of the tests, to prepare data that no screen can create. */
export const db = drizzle(client);

const passwordHash = hashPassword(PASSWORD);

export async function createUser(
  values: Partial<User> & Pick<User, 'name'>,
): Promise<User> {
  const id = values.id ?? crypto.randomUUID();
  const [user] = await db
    .insert(users)
    .values({
      email: `${id}@example.com`,
      emailVerified: true,
      ...values,
      id,
    })
    .returning();
  await db.insert(accounts).values({
    id,
    accountId: id,
    providerId: 'credential',
    userId: id,
    password: await passwordHash,
  });
  return user;
}

/** As if the person had signed in that long ago. */
export async function ageSessions(
  userId: string,
  minutes: number,
): Promise<void> {
  await db
    .update(sessions)
    .set({ createdAt: new Date(Date.now() - minutes * 60_000) })
    .where(eq(sessions.userId, userId));
}

/** The next request of that kind is over the limit of the person. */
export async function useUpRequests(
  action: LimitedAction,
  requester: string,
): Promise<void> {
  const [limit] = requestLimits[action];
  const values = {
    counter: getCounter(action, requester, limit),
    requestCount: limit.maxRequests,
    periodStartedAt: new Date(),
  };
  await db
    .insert(requestCounts)
    .values(values)
    .onConflictDoUpdate({ target: requestCounts.counter, set: values });
}

interface NewOrder extends Partial<Order> {
  userId: string;
  items?: Partial<OrderItem>[];
  payment?: Omit<PaymentInsert, 'orderId'>;
}

/** An order of one or more products, by default of $20.00 plus tax. */
export async function createOrder({
  items = [{}],
  payment,
  ...values
}: NewOrder): Promise<Order> {
  const [order] = await db
    .insert(orders)
    .values({
      status: 'PAID',
      paymentMethod: 'PHYSICAL',
      totalCents: 2_120,
      customerName: 'Test Customer',
      customerEmail: 'customer@example.com',
      shippingAddress: '1 Test Street',
      shippingCity: 'Miami',
      shippingState: 'Florida',
      shippingZipCode: '33101',
      ...values,
    })
    .returning();
  await db.insert(orderItems).values(
    items.map((item) => ({
      productName: 'Seed of Life',
      quantity: 1,
      priceCents: 2_000,
      ...item,
      orderId: order.id,
    })),
  );
  if (payment)
    await db.insert(payments).values({ ...payment, orderId: order.id });
  return order;
}

export async function getOrder(id: string): Promise<Order> {
  const [order] = await db.select().from(orders).where(eq(orders.id, id));
  return order;
}

export async function getOrdersOf(userId: string): Promise<Order[]> {
  return db.select().from(orders).where(eq(orders.userId, userId));
}

export async function publishSchedule(
  therapistId: string,
  hours: number[],
): Promise<void> {
  await db.insert(therapistSchedules).values(
    [1, 2, 3, 4, 5].flatMap((dayOfWeek) =>
      hours.map((hour) => ({
        therapistId,
        dayOfWeek,
        hour,
        isAvailable: true,
      })),
    ),
  );
}

export async function createAppointment(
  values: TherapeuticAppointmentInsert,
): Promise<string> {
  const [{ id }] = await db
    .insert(therapeuticAppointments)
    .values(values)
    .returning({ id: therapeuticAppointments.id });
  return id;
}
