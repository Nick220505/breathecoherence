import { eq } from 'drizzle-orm';

import type { Order } from '@/features/orders/schema';
import { refunds } from '@/features/refunds/schema';

import { expect, test } from '../fixtures';
import { DASHBOARD_REFUND_PREFIX, testCredentials } from '../services/settings';
import { createOrder, createUser, db } from '../support/database';
import { sendPayPalNotice, sendStripeNotice } from '../support/payment-notices';
import { waitForEmail } from '../support/services';

const TOTAL_CENTS = 2_120;

const createPaidOrder = async (
  provider: 'STRIPE' | 'PAYPAL',
  providerPaymentId: string,
): Promise<Order> => {
  const { id: userId } = await createUser({ name: 'Dana Dispute' });
  return createOrder({
    userId,
    paymentMethod: provider === 'STRIPE' ? 'CARD' : 'PAYPAL',
    payment: { provider, providerPaymentId, amountCents: TOTAL_CENTS },
  });
};

const getRefunds = (orderId: string) =>
  db.select().from(refunds).where(eq(refunds.orderId, orderId));

test('a refund made in the Stripe dashboard is recorded once', async ({
  request,
}) => {
  const paymentId = `pi_${crypto.randomUUID()}`;
  const order = await createPaidOrder('STRIPE', paymentId);
  const refund = {
    id: `re_${crypto.randomUUID()}`,
    status: 'succeeded',
    amount: 500,
    payment_intent: paymentId,
    metadata: {},
  };
  for (const type of ['refund.created', 'refund.updated'])
    await expect(await sendStripeNotice(request, type, refund)).toBeOK();

  expect(await getRefunds(order.id)).toMatchObject([
    { providerRefundId: refund.id, amountCents: 500, status: 'SUCCEEDED' },
  ]);
});

test('a refund made in the PayPal dashboard is recorded once', async ({
  request,
}) => {
  const captureId = `CAPTURE-${crypto.randomUUID()}`;
  const order = await createPaidOrder('PAYPAL', captureId);
  const refundId = `${DASHBOARD_REFUND_PREFIX}-${crypto.randomUUID()}`;
  const notice = {
    event_type: 'PAYMENT.CAPTURE.REFUNDED',
    resource: {
      id: refundId,
      links: [{ rel: 'up', href: `https://api.paypal.com/${captureId}` }],
    },
  };
  await expect(await sendPayPalNotice(request, notice)).toBeOK();
  await expect(await sendPayPalNotice(request, notice)).toBeOK();

  expect(await getRefunds(order.id)).toMatchObject([
    {
      providerRefundId: refundId,
      amountCents: TOTAL_CENTS,
      status: 'SUCCEEDED',
    },
  ]);
});

test('a refund of an unknown payment changes nothing', async ({ request }) => {
  await expect(
    await sendStripeNotice(request, 'refund.created', {
      id: `re_${crypto.randomUUID()}`,
      status: 'succeeded',
      amount: 500,
      payment_intent: { id: `pi_${crypto.randomUUID()}` },
      metadata: {},
    }),
  ).toBeOK();
  await expect(
    await sendPayPalNotice(request, {
      event_type: 'PAYMENT.REFUND.FAILED',
      resource: { id: `REFUND-${crypto.randomUUID()}` },
    }),
  ).toBeOK();
});

test('the store is warned about a dispute in Stripe', async ({ request }) => {
  const paymentId = `pi_${crypto.randomUUID()}`;
  const order = await createPaidOrder('STRIPE', paymentId);
  const id = `dp_${crypto.randomUUID()}`;
  await expect(
    await sendStripeNotice(request, 'charge.dispute.created', {
      id,
      amount: TOTAL_CENTS,
      reason: 'fraudulent',
      payment_intent: paymentId,
      evidence_details: { due_by: Date.UTC(2099, 0, 15) / 1_000 },
    }),
  ).toBeOK();
  const { subject } = await waitForEmail(
    testCredentials.ALERT_EMAIL,
    new RegExp(id),
  );
  expect(subject).toContain(`order ${order.id}, $21.20, reason fraudulent`);
  expect(subject).toContain('before 2099-01-15');
});

test('the store is warned about a dispute in PayPal', async ({ request }) => {
  const captureId = `CAPTURE-${crypto.randomUUID()}`;
  const order = await createPaidOrder('PAYPAL', captureId);
  const id = `PP-D-${crypto.randomUUID()}`;
  await expect(
    await sendPayPalNotice(request, {
      event_type: 'CUSTOMER.DISPUTE.CREATED',
      resource: {
        dispute_id: id,
        reason: 'MERCHANDISE_OR_SERVICE_NOT_RECEIVED',
        disputed_transactions: [{ seller_transaction_id: captureId }],
        dispute_amount: { value: '21.20' },
        seller_response_due_date: '2099-01-15T00:00:00.000Z',
      },
    }),
  ).toBeOK();
  const { subject } = await waitForEmail(
    testCredentials.ALERT_EMAIL,
    new RegExp(id),
  );
  expect(subject).toContain(`order ${order.id}`);
  expect(subject).toContain('before 2099-01-15');

  const unknownId = `PP-D-${crypto.randomUUID()}`;
  await expect(
    await sendPayPalNotice(request, {
      event_type: 'CUSTOMER.DISPUTE.CREATED',
      resource: { dispute_id: unknownId },
    }),
  ).toBeOK();
  const unknown = await waitForEmail(
    testCredentials.ALERT_EMAIL,
    new RegExp(unknownId),
  );
  expect(unknown.subject).toContain('not linked to an order');
});
