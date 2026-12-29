import { eq, inArray } from 'drizzle-orm';

import {
  addCalendarDays,
  getCurrentDateInFlorida,
} from '@/features/appointments/dates';
import { sessions } from '@/features/auth/schema';
import { scheduledJobs } from '@/features/jobs/schema';
import { orders } from '@/features/orders/schema';
import { products } from '@/features/products/schema';

import { expect, test } from '../fixtures';
import {
  testCredentials,
  UNREACHABLE_EMAIL_PREFIX,
} from '../services/settings';
import {
  createAppointment,
  createOrder,
  createUser,
  db,
  getOrder,
} from '../support/database';
import { checkout } from '../support/payment-notices';
import { callService, getEmails, waitForEmail } from '../support/services';

const headers = { Authorization: `Bearer ${testCredentials.CRON_SECRET}` };

test('a scheduled task needs its password', async ({ request }) => {
  for (const task of [
    'abandoned-orders',
    'appointment-reminders',
    'expired-reservations',
    'expired-sessions',
    'order-confirmations',
  ]) {
    const response = await request.get(`/api/cron/${task}`);
    expect(response.status()).toBe(401);
  }
});

test('a scheduled task writes down when it finished', async ({ request }) => {
  const startedAt = Date.now();
  await expect(
    await request.get('/api/cron/expired-sessions', { headers }),
  ).toBeOK();

  const [{ lastFinishedAt }] = await db
    .select()
    .from(scheduledJobs)
    .where(eq(scheduledJobs.name, 'expired-sessions'));
  expect(lastFinishedAt.getTime()).toBeGreaterThanOrEqual(startedAt);
});

test('an expired reservation is cancelled and its units come back', async ({
  request,
  createProduct,
}) => {
  const product = await createProduct({ stock: 4 });
  const { id: userId } = await createUser({ name: 'Eva Expired' });
  const order = await createOrder({
    userId,
    status: 'PENDING',
    reservedUntil: '2020-01-01',
    items: [{ productId: product.id, quantity: 2 }],
  });
  await expect(
    await request.get('/api/cron/expired-reservations', { headers }),
  ).toBeOK();
  await expect
    .poll(async () => (await getOrder(order.id)).status)
    .toBe('CANCELLED');
  const [{ stock }] = await db
    .select()
    .from(products)
    .where(eq(products.id, product.id));
  expect(stock).toBe(6);
});

test('a session that ended is deleted', async ({ request }) => {
  const { id: userId } = await createUser({ name: 'Sara Session' });
  await db.insert(sessions).values({
    id: crypto.randomUUID(),
    token: crypto.randomUUID(),
    userId,
    expiresAt: new Date('2020-01-01'),
    updatedAt: new Date('2020-01-01'),
  });

  await expect(
    await request.get('/api/cron/expired-sessions', { headers }),
  ).toBeOK();

  expect(await db.$count(sessions, eq(sessions.userId, userId))).toBe(0);
});

test('an online order is settled a day later with what its customer paid', async ({
  page,
  customer,
  request,
}) => {
  const orderCard = async () => {
    const response = await page.request.post(
      '/api/stripe/create-payment-intent',
      { data: checkout },
    );
    await expect(response).toBeOK();
    const { orderId, clientSecret } = await response.json();
    return { orderId, paymentId: clientSecret.split('_secret')[0] };
  };
  const orderPayPal = async () => {
    const response = await page.request.post('/api/paypal/create-order', {
      data: checkout,
    });
    await expect(response).toBeOK();
    const { paypalOrderId } = await response.json();
    const [order] = await db
      .select()
      .from(orders)
      .where(eq(orders.paypalOrderId, paypalOrderId));
    return { orderId: order.id, paypalOrderId };
  };
  const unpaid = await orderCard();
  const paid = await orderCard();
  const unpaidPayPal = await orderPayPal();
  const paidPayPal = await orderPayPal();
  const recent = await createOrder({
    userId: customer.id,
    status: 'PENDING',
    paymentMethod: 'PAYPAL',
  });
  await callService('pay-with-card', paid.paymentId);
  await callService('pay-with-paypal', paidPayPal.paypalOrderId);
  await db
    .update(orders)
    .set({ createdAt: new Date(Date.now() - 25 * 60 * 60 * 1_000) })
    .where(
      inArray(
        orders.id,
        [unpaid, paid, unpaidPayPal, paidPayPal].map(({ orderId }) => orderId),
      ),
    );

  await expect(
    await request.get('/api/cron/abandoned-orders', { headers }),
  ).toBeOK();
  const statuses = await Promise.all(
    [
      unpaid.orderId,
      unpaidPayPal.orderId,
      paid.orderId,
      paidPayPal.orderId,
      recent.id,
    ].map(async (id) => (await getOrder(id)).status),
  );
  expect(statuses).toEqual([
    'CANCELLED',
    'CANCELLED',
    'PAID',
    'PAID',
    'PENDING',
  ]);
});

test('an order without its email receives it later', async ({ request }) => {
  const { id: userId } = await createUser({ name: 'Mia Missing' });
  const email = `missing-${userId}@example.com`;
  const order = await createOrder({
    userId,
    customerEmail: email,
    paymentMethod: 'CARD',
  });
  await db
    .update(orders)
    .set({ createdAt: new Date(Date.now() - 2 * 60 * 60 * 1_000) })
    .where(eq(orders.id, order.id));
  await expect(
    await request.get('/api/cron/order-confirmations', { headers }),
  ).toBeOK();
  await waitForEmail(email, /Order Confirmation/);
});

test('a customer is reminded of the appointment of tomorrow', async ({
  request,
}) => {
  const customer = await createUser({ name: 'Rita Reminder' });
  const therapist = await createUser({ name: 'Theo', role: 'THERAPIST' });
  await createAppointment({
    therapistId: therapist.id,
    customerId: customer.id,
    appointmentDate: addCalendarDays(getCurrentDateInFlorida(), 1),
    hour: 9,
  });
  await expect(
    await request.get('/api/cron/appointment-reminders', { headers }),
  ).toBeOK();
  await waitForEmail(customer.email, /appointment/i);
});

test('the tasks go on when an email cannot be sent', async ({ request }) => {
  const { id: userId } = await createUser({ name: 'Ursula' });
  const customer = await createUser({
    name: 'Rita Reminder',
    email: `${UNREACHABLE_EMAIL_PREFIX}-${crypto.randomUUID()}@example.com`,
  });
  const therapist = await createUser({ name: 'Theo', role: 'THERAPIST' });
  await createAppointment({
    therapistId: therapist.id,
    customerId: customer.id,
    appointmentDate: addCalendarDays(getCurrentDateInFlorida(), 1),
    hour: 10,
  });
  for (const customerEmail of [customer.email, null]) {
    const order = await createOrder({
      userId,
      customerEmail,
      customerName: null,
      shippingAddress: null,
      paymentMethod: 'CARD',
    });
    await db
      .update(orders)
      .set({ createdAt: new Date(Date.now() - 2 * 60 * 60 * 1_000) })
      .where(eq(orders.id, order.id));
  }
  for (const task of ['appointment-reminders', 'order-confirmations'])
    await expect(await request.get(`/api/cron/${task}`, { headers })).toBeOK();
  const emails = await getEmails(customer.email);
  expect(emails).toHaveLength(0);
});
