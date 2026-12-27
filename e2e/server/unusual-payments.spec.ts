import type { Page } from '@playwright/test';
import { eq } from 'drizzle-orm';

import { orderItems, orders } from '@/features/orders/schema';
import { payments } from '@/features/payments/schema';
import { products } from '@/features/products/schema';
import { refunds } from '@/features/refunds/schema';

import { expect, test } from '../fixtures';
import {
  CHANGED_AMOUNT_EMAIL_PREFIX,
  UNREACHABLE_EMAIL_PREFIX,
} from '../services/settings';
import { createOrder, createUser, db, getOrder } from '../support/database';
import {
  checkout,
  sendPayPalNotice,
  sendStripeNotice,
} from '../support/payment-notices';
import { callService, waitForEmail } from '../support/services';

const getPayment = (orderId: string, metadata = {}) => ({
  id: `pi_${crypto.randomUUID()}`,
  amount: 2_120,
  amount_received: 2_120,
  currency: 'usd',
  status: 'succeeded',
  metadata: { orderId, ...metadata },
});

const createPendingOrder = async (
  values: Partial<Parameters<typeof createOrder>[0]> = {},
) => {
  const { id: userId } = await createUser({ name: 'Carla Customer' });
  return createOrder({
    userId,
    status: 'PENDING',
    paymentMethod: 'CARD',
    ...values,
  });
};

test('a paid order without an email uses the one of the payment', async ({
  request,
}) => {
  const withEmail = await createPendingOrder({ customerEmail: null });
  const customerEmail = `payer-${withEmail.id}@example.com`;
  await expect(
    await sendStripeNotice(
      request,
      'payment_intent.succeeded',
      getPayment(withEmail.id, {
        customerEmail,
        customerName: 'Carla Customer',
        customerAddress: '1 Test Street',
        customerCity: 'Miami',
        customerState: 'Florida',
        customerZipCode: '33101',
        locale: 'es',
      }),
    ),
  ).toBeOK();
  await waitForEmail(customerEmail, /./);

  const withoutEmail = await createPendingOrder({ customerEmail: null });
  await expect(
    await sendStripeNotice(
      request,
      'payment_intent.succeeded',
      getPayment(withoutEmail.id),
    ),
  ).toBeOK();
  expect((await getOrder(withoutEmail.id)).status).toBe('PAID');
});

test('a payment for a missing, cancelled or sold out order is accepted', async ({
  request,
  createProduct,
}) => {
  const product = await createProduct({ stock: 1 });
  const cancelled = await createPendingOrder({ status: 'CANCELLED' });
  const soldOut = await createPendingOrder({
    items: [{ productId: product.id, quantity: 2 }],
  });
  for (const orderId of ['missing', cancelled.id, soldOut.id])
    await expect(
      await sendStripeNotice(
        request,
        'payment_intent.succeeded',
        getPayment(orderId),
      ),
    ).toBeOK();
  expect((await getOrder(cancelled.id)).status).toBe('CANCELLED');
  expect((await getOrder(soldOut.id)).status).toBe('PENDING');
});

test('a card payment with another amount does not pay the order', async ({
  request,
}) => {
  const order = await createPendingOrder();
  await expect(
    await sendStripeNotice(request, 'payment_intent.succeeded', {
      ...getPayment(order.id),
      amount_received: 100,
    }),
  ).toBeOK();
  expect((await getOrder(order.id)).status).toBe('PENDING');
});

const createPayPalOrder = async (
  page: Page,
  {
    email = checkout.shippingDetails.email,
    items = checkout.items,
    totalCents = checkout.totalCents,
  } = {},
) => {
  const response = await page.request.post('/api/paypal/create-order', {
    data: {
      ...checkout,
      items,
      totalCents,
      shippingDetails: { ...checkout.shippingDetails, email },
    },
  });
  await expect(response).toBeOK();
  const { paypalOrderId }: { paypalOrderId: string } = await response.json();
  await callService('pay-with-paypal', paypalOrderId);
  return {
    event_type: 'PAYMENT.CAPTURE.COMPLETED',
    resource: {
      id: `CAPTURE-${paypalOrderId}`,
      supplementary_data: { related_ids: { order_id: paypalOrderId } },
    },
  };
};

const getLastOrder = async (userId: string) => {
  const [order] = await db
    .select()
    .from(orders)
    .where(eq(orders.userId, userId));
  return order;
};

test('PayPal does not pay an order with another amount', async ({
  page,
  customer,
  request,
}) => {
  const notice = await createPayPalOrder(page, {
    email: `${CHANGED_AMOUNT_EMAIL_PREFIX}@example.com`,
  });
  await expect(await sendPayPalNotice(request, notice)).toBeOK();
  expect((await getLastOrder(customer.id)).status).toBe('PENDING');
});

test('a PayPal payment is recorded without its email', async ({
  page,
  customer,
  request,
}) => {
  const notice = await createPayPalOrder(page, {
    email: `${UNREACHABLE_EMAIL_PREFIX}@example.com`,
  });
  await expect(await sendPayPalNotice(request, notice)).toBeOK();
  expect((await getLastOrder(customer.id)).status).toBe('PAID');
});

test('PayPal pays a sold out order and one that is gone', async ({
  page,
  customer,
  request,
  createProduct,
}) => {
  const product = await createProduct({ stock: 1 });
  const notice = await createPayPalOrder(page, {
    items: [{ id: product.id, quantity: 1 }],
    totalCents: 2_140,
  });
  await db
    .update(products)
    .set({ stock: 0 })
    .where(eq(products.id, product.id));
  await expect(await sendPayPalNotice(request, notice)).toBeOK();
  const order = await getLastOrder(customer.id);
  expect(order.status).toBe('PENDING');

  await db.delete(payments).where(eq(payments.orderId, order.id));
  await db.delete(orderItems).where(eq(orderItems.orderId, order.id));
  await db.delete(orders).where(eq(orders.id, order.id));
  await expect(await sendPayPalNotice(request, notice)).toBeOK();
});

for (const [status, failure, expected] of [
  ['succeeded', null, 'SUCCEEDED'],
  ['failed', 'expired_or_canceled_card', 'FAILED'],
  ['canceled', null, 'FAILED'],
] as const) {
  test(`a refund that Stripe reports as ${status} is recorded`, async ({
    request,
  }) => {
    const order = await createPendingOrder({
      status: 'CANCELLED',
      payment: {
        provider: 'STRIPE',
        providerPaymentId: `pi_${crypto.randomUUID()}`,
        amountCents: 2_120,
      },
    });
    const [payment] = await db
      .select()
      .from(payments)
      .where(eq(payments.orderId, order.id));
    const providerRefundId = `re_${crypto.randomUUID()}`;
    const [refund] = await db
      .insert(refunds)
      .values({
        orderId: order.id,
        paymentId: payment.id,
        amountCents: 2_120,
        providerRefundId,
      })
      .returning();
    await expect(
      await sendStripeNotice(request, 'refund.updated', {
        id: providerRefundId,
        status,
        failure_reason: failure ?? undefined,
        metadata: { refundId: refund.id, attempt: '1' },
      }),
    ).toBeOK();
    const [recorded] = await db
      .select()
      .from(refunds)
      .where(eq(refunds.id, refund.id));
    expect(recorded.status).toBe(expected);
  });
}
