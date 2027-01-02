import { http, HttpResponse } from 'msw/http';

import {
  CHANGED_AMOUNT_EMAIL_PREFIX,
  DASHBOARD_REFUND_PREFIX,
  DECLINED_CAPTURE_EMAIL_PREFIX,
  NO_PAYMENTS_EMAIL_PREFIX,
  PENDING_REFUND_MARK,
  REJECTED_PAYPAL_EMAIL_PREFIX,
  REJECTED_REFUND_MARK,
  VALID_PAYPAL_SIGNATURE,
} from './settings.ts';
import { state, type FakePayPalOrder } from './state.ts';

const PAYPAL_API = 'https://api-m.sandbox.paypal.com';

interface NewPayPalOrder {
  purchase_units: FakePayPalOrder['purchase_units'];
  payment_source?: { paypal?: FakePayPalOrder['payer'] };
}

const isFrom = ({ payer }: Pick<FakePayPalOrder, 'payer'>, prefix: string) =>
  Boolean(payer?.email_address?.startsWith(prefix));

const reject = (description: string, issue?: string) =>
  HttpResponse.json(
    { message: 'The request was rejected', details: [{ issue, description }] },
    { status: 422 },
  );

const notFound = () =>
  HttpResponse.json({ message: 'No such object' }, { status: 404 });

/** What happens at PayPal when a customer pays. */
export function capturePayPalOrder(order: FakePayPalOrder): FakePayPalOrder {
  const [purchaseUnit] = order.purchase_units;
  order.status = 'COMPLETED';
  purchaseUnit.payments = {
    captures: [
      {
        id: `CAPTURE-${order.id}`,
        status: 'COMPLETED',
        amount: { value: purchaseUnit.amount.value },
      },
    ],
  };
  return order;
}

/** PayPal can answer with success and say inside that nothing was charged. */
const declinePayPalOrder = (order: FakePayPalOrder): FakePayPalOrder => {
  const declinedOrder = structuredClone(order);
  const [purchaseUnit] = declinedOrder.purchase_units;
  declinedOrder.status = 'COMPLETED';
  purchaseUnit.payments = {
    captures: [
      {
        id: `CAPTURE-${order.id}`,
        status: 'DECLINED',
        amount: { value: purchaseUnit.amount.value },
      },
    ],
  };
  return declinedOrder;
};

export const paypalHandlers = [
  http.post(`${PAYPAL_API}/v1/oauth2/token`, () =>
    HttpResponse.json({ access_token: 'only-for-tests', expires_in: 32_400 }),
  ),

  http.post<never, NewPayPalOrder>(
    `${PAYPAL_API}/v2/checkout/orders`,
    async ({ request }) => {
      const { purchase_units, payment_source } = await request.json();
      const payer = payment_source?.paypal;
      if (isFrom({ payer }, NO_PAYMENTS_EMAIL_PREFIX))
        return reject('PayPal is not available');
      if (isFrom({ payer }, CHANGED_AMOUNT_EMAIL_PREFIX))
        purchase_units[0].amount.value = '1.00';

      const id = crypto.randomUUID().replaceAll('-', '').toUpperCase();
      state.paypalOrders.set(id, {
        id,
        status: 'CREATED',
        purchase_units,
        payer,
      });
      return HttpResponse.json({ id });
    },
  ),

  http.patch<{ id: string }, { value: string }[]>(
    `${PAYPAL_API}/v2/checkout/orders/:id`,
    async ({ params, request }) => {
      const order = state.paypalOrders.get(params.id);
      if (!order) return notFound();

      const [change] = await request.json();
      order.purchase_units[0].custom_id = change.value;
      return new HttpResponse(null, { status: 204 });
    },
  ),

  http.get<{ id: string }>(
    `${PAYPAL_API}/v2/checkout/orders/:id`,
    ({ params }) => {
      const order = state.paypalOrders.get(params.id);
      return order ? HttpResponse.json(order) : notFound();
    },
  ),

  http.post<{ id: string }>(
    `${PAYPAL_API}/v2/checkout/orders/:id/capture`,
    ({ params }) => {
      const order = state.paypalOrders.get(params.id);
      if (!order) return notFound();
      if (isFrom(order, REJECTED_PAYPAL_EMAIL_PREFIX))
        return reject('The account has no money', 'INSTRUMENT_DECLINED');
      if (isFrom(order, DECLINED_CAPTURE_EMAIL_PREFIX))
        return HttpResponse.json(declinePayPalOrder(order));
      return HttpResponse.json(capturePayPalOrder(order));
    },
  ),

  http.get<{ id: string }>(
    `${PAYPAL_API}/v2/payments/refunds/:id`,
    ({ params }) => {
      if (params.id.startsWith(DASHBOARD_REFUND_PREFIX))
        return HttpResponse.json({
          id: params.id,
          status: 'COMPLETED',
          amount: { value: '21.20' },
        });
      const refund = state.paypalRefunds.get(params.id);
      return refund ? HttpResponse.json(refund) : notFound();
    },
  ),

  http.post<{ id: string }>(
    `${PAYPAL_API}/v2/payments/captures/:id/refund`,
    ({ params }) => {
      if (params.id.includes(REJECTED_REFUND_MARK))
        return reject('The capture is too old');

      const refund = {
        id: `REFUND-${params.id}`,
        status: params.id.includes(PENDING_REFUND_MARK)
          ? 'PENDING'
          : 'COMPLETED',
      };
      state.paypalRefunds.set(refund.id, refund);
      return HttpResponse.json(refund);
    },
  ),

  http.post<never, { transmission_sig: string }>(
    `${PAYPAL_API}/v1/notifications/verify-webhook-signature`,
    async ({ request }) => {
      const { transmission_sig } = await request.json();
      return HttpResponse.json({
        verification_status:
          transmission_sig === VALID_PAYPAL_SIGNATURE ? 'SUCCESS' : 'FAILURE',
      });
    },
  ),
];
