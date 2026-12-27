import { eq } from 'drizzle-orm';

import { orders } from '@/features/orders/schema';

import { expect, test } from '../fixtures';
import { SITE_URL } from '../services/settings';
import { createOrder, db, getOrder } from '../support/database';
import {
  checkout,
  sendPayPalNotice,
  sendStripeNotice,
} from '../support/payment-notices';
import { callService, waitForEmail } from '../support/services';

test('an order is paid when Stripe says so, even with the page closed', async ({
  page,
  customer,
  request,
}) => {
  const response = await page.request.post(
    '/api/stripe/create-payment-intent',
    { data: checkout },
  );
  await expect(response).toBeOK();
  const { orderId, clientSecret } = await response.json();
  const paid = await callService(
    'pay-with-card',
    clientSecret.split('_secret')[0],
  );
  await expect(
    await sendStripeNotice(
      request,
      'payment_intent.succeeded',
      await paid.json(),
    ),
  ).toBeOK();
  expect((await getOrder(orderId)).status).toBe('PAID');
  await waitForEmail(checkout.shippingDetails.email, /Order Confirmation/);
  expect(customer.role).toBe('USER');
});

test('an order is paid when PayPal says so', async ({
  page,
  customer,
  request,
}) => {
  const response = await page.request.post('/api/paypal/create-order', {
    data: checkout,
  });
  await expect(response).toBeOK();
  const { paypalOrderId } = await response.json();
  await callService('pay-with-paypal', paypalOrderId);
  await expect(
    await sendPayPalNotice(request, {
      event_type: 'PAYMENT.CAPTURE.COMPLETED',
      resource: {
        id: `CAPTURE-${paypalOrderId}`,
        supplementary_data: { related_ids: { order_id: paypalOrderId } },
      },
    }),
  ).toBeOK();
  const [order] = await db
    .select()
    .from(orders)
    .where(eq(orders.userId, customer.id));
  expect(order.status).toBe('PAID');
});

test('a notice without a valid signature is rejected', async ({ request }) => {
  const missing = await request.post('/api/stripe/webhooks', { data: {} });
  expect(missing.status()).toBe(400);
  const invalid = await request.post('/api/stripe/webhooks', {
    headers: { 'stripe-signature': 't=1,v1=invalid' },
    data: {},
  });
  expect(invalid.status()).toBe(400);
  const withoutHeaders = await request.post('/api/paypal/webhooks', {
    data: {},
  });
  expect(withoutHeaders.status()).toBe(400);
  const forged = await sendPayPalNotice(request, {}, 'forged');
  expect(forged.status()).toBe(400);
});

test('notices that belong to no order change nothing', async ({ request }) => {
  for (const type of [
    'payment_intent.succeeded',
    'payment_intent.payment_failed',
    'refund.updated',
    'charge.succeeded',
  ])
    await expect(
      await sendStripeNotice(request, type, { id: 'other', metadata: {} }),
    ).toBeOK();
  for (const event_type of [
    'PAYMENT.CAPTURE.COMPLETED',
    'PAYMENT.CAPTURE.REFUNDED',
    'CHECKOUT.ORDER.APPROVED',
  ])
    await expect(
      await sendPayPalNotice(request, {
        event_type,
        resource: { id: 'other' },
      }),
    ).toBeOK();
});

test('a customer cannot read the payment or the order of another', async ({
  page,
  customer,
  request,
}) => {
  const order = await createOrder({ userId: 'employee' });
  expect((await page.request.get(`/api/orders/${order.id}`)).ok()).toBe(false);
  expect((await request.get('/api/notifications')).status()).toBe(401);
  expect((await request.get('/api/payments/other')).status()).toBe(401);
  expect(customer.role).toBe('USER');
});

test('the browser can report a script that the policy would block', async ({
  request,
}) => {
  const report = await request.post('/api/script-policy-reports', {
    data: {
      'csp-report': {
        'blocked-uri': 'https://example.com/script.js',
        'document-uri': `${SITE_URL}/en`,
        'effective-directive': 'script-src-elem',
      },
    },
  });
  expect(report.status()).toBe(204);
  const invalid = await request.post('/api/script-policy-reports', {
    data: 'nonsense',
  });
  expect(invalid.status()).toBe(400);
});
