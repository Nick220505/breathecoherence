import type { APIRequestContext } from '@playwright/test';
import { eq } from 'drizzle-orm';

import type { UserRole } from '@/features/auth/types';
import { orderItems } from '@/features/orders/schema';

import { expect, test } from '../fixtures';
import { DRAWING_URL, SITE_URL } from '../services/settings';
import { catalog, essences, seedOfLife } from '../support/catalog';
import { createOrder, createUser, db } from '../support/database';
import { turnOnTwoSteps } from '../support/two-step';
import { PASSWORD } from '../support/users';

const checkout = {
  totalCents: 2_354,
  items: [{ id: seedOfLife.id, quantity: 1 }],
  shippingDetails: {
    name: 'Carla Customer',
    email: 'refused@example.com',
    address: '1 Test Street',
    city: 'Miami',
    state: 'FL',
    postalCode: '33101',
  },
};
const product = {
  name: 'Never saved',
  description: 'A product that no test saves',
  categoryId: catalog.sacredGeometry.id,
  image: null,
  priceCents: 1_000,
  stock: 1,
  minStock: 0,
};
const category = {
  name: 'Never saved',
  description: 'A category that no test saves',
};

interface Endpoint {
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  path: string;
  /** A valid request, so only the missing permission or record is refused. */
  data?: unknown;
  /** Who can use it, when it is not every signed in person. */
  allowedRole?: UserRole;
  /** The answer when the address or the data names something missing. */
  missing?: number;
}

const endpoints: Endpoint[] = [
  { method: 'GET', path: '/api/notifications' },
  {
    method: 'POST',
    path: '/api/categories',
    data: category,
    allowedRole: 'ADMIN',
  },
  {
    method: 'PUT',
    path: '/api/categories/missing',
    data: category,
    allowedRole: 'ADMIN',
    missing: 404,
  },
  {
    method: 'DELETE',
    path: '/api/categories/missing',
    allowedRole: 'ADMIN',
    missing: 404,
  },
  {
    method: 'POST',
    path: '/api/products',
    data: product,
    allowedRole: 'EMPLOYEE',
  },
  {
    method: 'PUT',
    path: '/api/products/missing',
    data: product,
    allowedRole: 'EMPLOYEE',
    missing: 404,
  },
  {
    method: 'PATCH',
    path: '/api/products/missing',
    data: { isActive: false },
    allowedRole: 'ADMIN',
    missing: 404,
  },
  {
    method: 'DELETE',
    path: '/api/products/missing',
    allowedRole: 'ADMIN',
    missing: 404,
  },
  { method: 'GET', path: '/api/orders/missing', missing: 404 },
  {
    method: 'PATCH',
    path: '/api/orders/missing',
    data: { status: 'PAID' },
    allowedRole: 'EMPLOYEE',
    missing: 404,
  },
  {
    method: 'PUT',
    path: '/api/orders/missing/shipping',
    data: checkout.shippingDetails,
    missing: 404,
  },
  {
    method: 'POST',
    path: '/api/orders/missing/return-requests',
    data: {
      type: 'RETURN',
      reason: 'It arrived broken',
      items: [{ orderItemId: 'missing', quantity: 1 }],
    },
    missing: 404,
  },
  { method: 'POST', path: '/api/orders/physical-payment', data: checkout },
  { method: 'POST', path: '/api/paypal/create-order', data: checkout },
  { method: 'POST', path: '/api/stripe/create-payment-intent', data: checkout },
  {
    method: 'POST',
    path: '/api/paypal/capture',
    data: { paypalOrderId: 'MISSING' },
    missing: 500,
  },
  { method: 'GET', path: '/api/payments/missing', missing: 500 },
  { method: 'POST', path: '/api/payments/missing/confirm', missing: 500 },
  {
    method: 'PATCH',
    path: '/api/refunds/missing',
    data: { action: 'RETRY' },
    allowedRole: 'EMPLOYEE',
    missing: 404,
  },
  {
    method: 'PATCH',
    path: '/api/return-requests/missing',
    data: { status: 'APPROVED' },
    allowedRole: 'EMPLOYEE',
    missing: 404,
  },
  {
    method: 'PUT',
    path: '/api/therapeutic-appointments/blocks',
    data: { blockDate: '2020-01-06', hours: [9], isBlocked: true },
    allowedRole: 'THERAPIST',
    missing: 409,
  },
  {
    method: 'PUT',
    path: '/api/therapeutic-appointments/schedule',
    data: {},
    allowedRole: 'THERAPIST',
  },
  {
    method: 'GET',
    path: '/api/therapeutic-appointments/therapist-details',
    allowedRole: 'THERAPIST',
  },
  {
    method: 'POST',
    path: '/api/therapeutic-appointments/bookings',
    data: { therapistId: 'missing', appointmentDate: '2020-01-06', hour: 9 },
    allowedRole: 'USER',
    missing: 409,
  },
  {
    method: 'PATCH',
    path: '/api/therapeutic-appointments/bookings/missing',
    data: { action: 'cancel' },
    allowedRole: 'USER',
    missing: 404,
  },
  {
    method: 'PATCH',
    path: '/api/therapeutic-appointments/notifications',
    data: { notificationIds: ['missing'] },
  },
];

const send = async (
  request: APIRequestContext,
  { method, path }: Endpoint,
  data?: unknown,
) => {
  const response = await request.fetch(path, {
    method,
    data,
    headers: { Origin: SITE_URL },
  });
  return response.status();
};

const signInAs = async (request: APIRequestContext, role: UserRole) => {
  const user = await createUser({
    name: `Test ${role}`,
    role,
  });
  await expect(
    await request.post('/api/auth/sign-in/email', {
      data: { email: user.email, password: PASSWORD },
      headers: { Origin: SITE_URL },
    }),
  ).toBeOK();
  if (role !== 'USER') await turnOnTwoSteps(request);
  return user;
};

test('the store does not show a drawing that could run code', async ({
  request,
}) => {
  const drawing = await request.get('/_next/image', {
    params: { url: DRAWING_URL, w: '640', q: '75' },
  });
  expect(drawing.status()).toBe(400);
  expect(await drawing.text()).not.toContain('<svg');
});

test('a visitor cannot use the private endpoints', async ({ request }) => {
  for (const endpoint of endpoints)
    expect
      .soft(await send(request, endpoint, endpoint.data), endpoint.path)
      .toBe(401);
});

test('a customer cannot use the endpoints of the staff', async ({
  request,
}) => {
  await signInAs(request, 'USER');
  for (const endpoint of endpoints.filter(
    ({ allowedRole }) => allowedRole && allowedRole !== 'USER',
  ))
    expect
      .soft(await send(request, endpoint, endpoint.data), endpoint.path)
      .toBe(403);
});

for (const role of ['USER', 'EMPLOYEE', 'THERAPIST'] satisfies UserRole[]) {
  test(`the server checks what a ${role} sends`, async ({ request }) => {
    await signInAs(request, role);
    for (const endpoint of endpoints.filter(
      ({ allowedRole = 'USER' }) => allowedRole === role,
    )) {
      if (endpoint.data || endpoint.path.endsWith('therapist-details'))
        expect
          .soft(await send(request, endpoint, {}), `${endpoint.path}, no data`)
          .toBe(400);
      if (endpoint.missing)
        expect
          .soft(await send(request, endpoint, endpoint.data), endpoint.path)
          .toBe(endpoint.missing);
    }
  });
}

test.describe('as an administrator', () => {
  test.use({ storageState: 'e2e/.auth/admin.json' });

  test('the server checks what an ADMIN sends', async ({ request }) => {
    for (const endpoint of endpoints.filter(
      ({ allowedRole }) => allowedRole === 'ADMIN',
    )) {
      if (endpoint.data)
        expect
          .soft(await send(request, endpoint, {}), `${endpoint.path}, no data`)
          .toBe(400);
      if (endpoint.missing)
        expect
          .soft(await send(request, endpoint, endpoint.data), endpoint.path)
          .toBe(endpoint.missing);
    }
  });
});

test('no payment method accepts an order that is not correct', async ({
  request,
  createProduct,
}) => {
  await signInAs(request, 'USER');
  const soldOut = await createProduct({ stock: 0 });
  const attempts = [
    { status: 404, items: [{ id: 'missing', quantity: 1 }] },
    { status: 409, items: [{ id: soldOut.id, quantity: 1 }] },
    { status: 409, items: checkout.items, totalCents: 1 },
    { status: 400, items: [{ id: essences[0].id, quantity: 1 }] },
    {
      status: 400,
      shippingDetails: { ...checkout.shippingDetails, address: '      ' },
    },
  ];
  for (const path of [
    '/api/orders/physical-payment',
    '/api/paypal/create-order',
    '/api/stripe/create-payment-intent',
  ])
    for (const { status, ...change } of attempts)
      expect
        .soft(
          await send(
            request,
            { method: 'POST', path },
            { ...checkout, ...change },
          ),
          `${path} ${JSON.stringify(change)}`,
        )
        .toBe(status);

  expect(
    await send(
      request,
      { method: 'POST', path: '/api/orders/physical-payment' },
      {
        ...checkout,
        items: [{ id: seedOfLife.id, quantity: 21 }],
        totalCents: 49_665,
      },
    ),
  ).toBe(409);
});

test('the payment of another customer is private', async ({
  page,
  customer,
  request,
}) => {
  const [card, paypal] = await Promise.all(
    ['/api/stripe/create-payment-intent', '/api/paypal/create-order'].map(
      async (path) => {
        const response = await page.request.post(path, { data: checkout });
        return response.json();
      },
    ),
  );
  const paymentIntentId = card.clientSecret.split('_secret')[0];
  await signInAs(request, 'USER');
  expect(
    await send(request, {
      method: 'GET',
      path: `/api/payments/${paymentIntentId}`,
    }),
  ).toBe(403);
  expect(
    await send(request, {
      method: 'POST',
      path: `/api/payments/${paymentIntentId}/confirm`,
    }),
  ).toBe(403);
  expect(
    await send(
      request,
      { method: 'POST', path: '/api/paypal/capture' },
      { paypalOrderId: paypal.paypalOrderId },
    ),
  ).toBe(403);

  // Its owner can read it, but PayPal has not approved the other one yet.
  await expect(
    await page.request.get(`/api/payments/${paymentIntentId}`),
  ).toBeOK();
  const capture = await page.request.post('/api/paypal/capture', {
    data: { paypalOrderId: paypal.paypalOrderId },
  });
  expect(capture.status()).toBe(502);
  expect(customer.role).toBe('USER');
});

test('an order is returned only once and within its units', async ({
  request,
}) => {
  const customer = await signInAs(request, 'USER');
  const order = await createOrder({ userId: customer.id });
  const pendingOrder = await createOrder({
    userId: customer.id,
    status: 'PENDING',
  });
  const requestReturn = async (orderId: string, quantity: number) => {
    const [item] = await db
      .select()
      .from(orderItems)
      .where(eq(orderItems.orderId, orderId));
    return send(
      request,
      { method: 'POST', path: `/api/orders/${orderId}/return-requests` },
      {
        type: 'RETURN',
        reason: 'It arrived broken',
        items: [{ orderItemId: item.id, quantity }],
      },
    );
  };
  expect(await requestReturn(pendingOrder.id, 1)).toBe(409);
  expect(await requestReturn(order.id, 5)).toBe(409);
  expect(await requestReturn(order.id, 1)).toBe(201);
  expect(await requestReturn(order.id, 1)).toBe(409);
  expect(
    await send(
      request,
      { method: 'PUT', path: `/api/orders/${order.id}/shipping` },
      checkout.shippingDetails,
    ),
  ).toBe(409);
});
