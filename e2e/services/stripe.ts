import { http, HttpResponse } from 'msw/http';

import {
  NO_PAYMENTS_EMAIL_PREFIX,
  PENDING_REFUND_MARK,
  REJECTED_REFUND_MARK,
  TAX_OUTAGE_ZIP_CODE,
  UNKNOWN_ZIP_CODE,
} from './settings.ts';
import { state, type FakeRefund, type FakeTaxLine } from './state.ts';

const STRIPE_API = 'https://api.stripe.com/v1';

const STATE_TAX_PERCENT = 6;
/** The counties of the ZIP codes in the tests, with their real tax. */
const counties = [
  { zipCodePrefix: '331', name: 'Miami-Dade', taxPercent: 1 },
  { zipCodePrefix: '336', name: 'Hillsborough', taxPercent: 1.5 },
  { zipCodePrefix: '344', name: 'Citrus', taxPercent: 0 },
];

const buildTaxLine = (
  reference: string,
  amount: number,
  county: (typeof counties)[number],
): FakeTaxLine => {
  const stateTax = Math.round((amount * STATE_TAX_PERCENT) / 100);
  const countyTax = Math.round((amount * county.taxPercent) / 100);
  return {
    reference,
    amount_tax: stateTax + countyTax,
    tax_breakdown: [
      {
        amount: stateTax,
        jurisdiction: { level: 'state', display_name: 'Florida' },
        taxability_reason: 'standard_rated',
      },
      {
        amount: countyTax,
        jurisdiction: { level: 'county', display_name: county.name },
        taxability_reason: 'standard_rated',
      },
    ],
  };
};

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
  http.post(`${STRIPE_API}/tax/calculations`, async ({ request }) => {
    const form = new URLSearchParams(await request.text());
    const zipCode = form.get('customer_details[address][postal_code]') ?? '';
    if (zipCode === TAX_OUTAGE_ZIP_CODE)
      return HttpResponse.json(
        { error: { type: 'api_error', message: 'Outage' } },
        { status: 500 },
      );

    const county = counties.find(({ zipCodePrefix }) =>
      zipCode.startsWith(zipCodePrefix),
    );
    if (!county || zipCode === UNKNOWN_ZIP_CODE)
      return HttpResponse.json(
        {
          error: {
            type: 'invalid_request_error',
            code: 'customer_tax_location_invalid',
            message: 'Unknown address',
          },
        },
        { status: 400 },
      );

    const id = `taxcalc_${crypto.randomUUID().replaceAll('-', '')}`;
    const lines = [...form]
      .filter(([key]) => /^line_items\[\d+\]\[amount\]$/.test(key))
      .map(([key, amount]) =>
        buildTaxLine(
          form.get(key.replace('[amount]', '[reference]')) ?? '',
          Number(amount),
          county,
        ),
      );
    state.taxCalculations.set(id, lines);
    return HttpResponse.json({
      id,
      object: 'tax.calculation',
      tax_amount_exclusive: lines.reduce(
        (sum, { amount_tax }) => sum + amount_tax,
        0,
      ),
    });
  }),

  http.get(`${STRIPE_API}/tax/calculations/:id/line_items`, ({ params }) => {
    const lines = state.taxCalculations.get(String(params.id));
    return lines
      ? HttpResponse.json({ object: 'list', has_more: false, data: lines })
      : notFound();
  }),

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
