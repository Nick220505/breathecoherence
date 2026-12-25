import { http, HttpResponse } from 'msw/http';

import {
  NO_PAYMENTS_EMAIL_PREFIX,
  PENDING_REFUND_MARK,
  REJECTED_REFUND_MARK,
} from './settings.ts';
import { state, type FakeRefund } from './state.ts';

const STRIPE_API = 'https://api.stripe.com/v1';

const readMetadata = (form: URLSearchParams): Record<string, string> =>
  Object.fromEntries(
    [...form].flatMap(([key, value]) => {
      const name = /^metadata\[(.+)\]$/.exec(key)?.[1];
      return name ? [[name, value]] : [];
    }),
  );

const notFound = () =>
  HttpResponse.json(
    { error: { type: 'invalid_request_error', message: 'No such object' } },
    { status: 404 },
  );

export const stripeHandlers = [
  http.post(`${STRIPE_API}/payment_intents`, async ({ request }) => {
    const form = new URLSearchParams(await request.text());
    const metadata = readMetadata(form);
    if (metadata.customerEmail?.startsWith(NO_PAYMENTS_EMAIL_PREFIX))
      return HttpResponse.json(
        { error: { type: 'invalid_request_error', message: 'Not available' } },
        { status: 400 },
      );

    const id = `pi_${crypto.randomUUID().replaceAll('-', '')}`;
    state.paymentIntents.set(id, {
      id,
      object: 'payment_intent',
      status: 'requires_payment_method',
      amount: Number(form.get('amount')),
      amount_received: 0,
      currency: form.get('currency') ?? '',
      client_secret: `${id}_secret_test`,
      metadata,
    });
    return HttpResponse.json(state.paymentIntents.get(id));
  }),

  http.get(`${STRIPE_API}/payment_intents`, () =>
    HttpResponse.json({
      object: 'list',
      has_more: false,
      data: [...state.paymentIntents.values()],
    }),
  ),

  http.post(`${STRIPE_API}/payment_intents/:id/cancel`, ({ params }) => {
    const paymentIntent = state.paymentIntents.get(String(params.id));
    if (!paymentIntent) return notFound();

    paymentIntent.status = 'canceled';
    return HttpResponse.json(paymentIntent);
  }),

  http.get(`${STRIPE_API}/payment_intents/:id`, ({ params }) => {
    const paymentIntent = state.paymentIntents.get(String(params.id));
    return paymentIntent ? HttpResponse.json(paymentIntent) : notFound();
  }),

  http.get(`${STRIPE_API}/refunds`, ({ request }) => {
    const paymentIntentId = new URL(request.url).searchParams.get(
      'payment_intent',
    );
    return HttpResponse.json({
      object: 'list',
      has_more: false,
      data: [...state.refunds.values()].filter(
        ({ payment_intent }) => payment_intent === paymentIntentId,
      ),
    });
  }),

  http.get(`${STRIPE_API}/refunds/:id`, ({ params }) => {
    const refund = state.refunds.get(String(params.id));
    return refund ? HttpResponse.json(refund) : notFound();
  }),

  http.post(`${STRIPE_API}/refunds`, async ({ request }) => {
    const form = new URLSearchParams(await request.text());
    const paymentIntentId = form.get('payment_intent') ?? '';
    if (paymentIntentId.includes(REJECTED_REFUND_MARK))
      return HttpResponse.json(
        {
          error: {
            type: 'invalid_request_error',
            message: 'The charge was already disputed',
          },
        },
        { status: 400 },
      );

    const refund: FakeRefund = {
      id: `re_${crypto.randomUUID().replaceAll('-', '')}`,
      object: 'refund',
      status: paymentIntentId.includes(PENDING_REFUND_MARK)
        ? 'pending'
        : 'succeeded',
      amount: Number(form.get('amount')),
      payment_intent: paymentIntentId,
      metadata: readMetadata(form),
    };
    state.refunds.set(refund.id, refund);
    return HttpResponse.json(refund);
  }),
];
