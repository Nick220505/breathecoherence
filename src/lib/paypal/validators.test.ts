import { describe, expect, test } from 'vitest';

import {
  accessTokenSchema,
  apiErrorResponseSchema,
  createdOrderSchema,
  orderSchema,
  refundSchema,
  webhookVerificationSchema,
} from './validators';

const order = {
  id: 'PAYPAL-1',
  status: 'COMPLETED',
  purchase_units: [
    {
      custom_id: 'order-1.signature',
      amount: { currency_code: 'USD', value: '21.40' },
      payments: {
        captures: [
          { id: 'CAPTURE-1', status: 'COMPLETED', amount: { value: '21.40' } },
        ],
      },
    },
  ],
  payer: {
    email_address: 'ana@example.com',
    name: { given_name: 'Ana' },
    address: { admin_area_1: 'FL', postal_code: '33101' },
  },
};

const withAmount = (value: string) => ({
  ...order,
  purchase_units: [{ amount: { currency_code: 'USD', value } }],
});

describe('orderSchema', () => {
  test('reads a paid order and turns the captured amount into a number', () => {
    const { purchase_units: units } = orderSchema.parse(order);

    expect(units[0].amount?.value).toBe('21.40');
    expect(units[0].payments?.captures?.[0].amount.value).toBe(21.4);
  });

  test('reads an order that nobody has paid yet', () => {
    const newOrder = {
      id: 'PAYPAL-1',
      status: 'CREATED',
      purchase_units: [{}],
    };

    expect(orderSchema.parse(newOrder)).toEqual(newOrder);
  });

  test.each(['', '-5', '21,40', '1e3', '21.', 'free'])(
    'rejects the amount "%s"',
    (value) => {
      expect(orderSchema.safeParse(withAmount(value)).success).toBe(false);
    },
  );

  test.each(['0', '-1', 'free'])('rejects a captured amount of %s', (value) => {
    const capture = { id: 'CAPTURE-1', amount: { value } };

    expect(
      orderSchema.safeParse({
        ...order,
        purchase_units: [{ payments: { captures: [capture] } }],
      }).success,
    ).toBe(false);
  });

  test('rejects an order without products', () => {
    expect(
      orderSchema.safeParse({ ...order, purchase_units: [] }).success,
    ).toBe(false);
  });
});

describe('the other answers of PayPal', () => {
  test('an access token needs a text and a time to expire', () => {
    const token = { access_token: 'token-1', expires_in: 28_800 };

    expect(accessTokenSchema.parse(token)).toEqual(token);
    for (const change of [
      { access_token: '' },
      { expires_in: 0 },
      { expires_in: '28800' },
    ])
      expect(accessTokenSchema.safeParse({ ...token, ...change }).success).toBe(
        false,
      );
  });

  test('a refund may come without an amount or our reference', () => {
    const refund = { id: 'REFUND-1', status: 'PENDING' };

    expect(refundSchema.parse(refund)).toEqual(refund);
    expect(
      refundSchema.parse({ ...refund, amount: { value: '5.50' } }).amount,
    ).toEqual({ value: 5.5 });
    expect(
      refundSchema.safeParse({ ...refund, amount: { value: '0' } }).success,
    ).toBe(false);
  });

  test('a new order and a checked notice need their value', () => {
    expect(createdOrderSchema.parse({ id: 'PAYPAL-1' })).toEqual({
      id: 'PAYPAL-1',
    });
    expect(createdOrderSchema.safeParse({ id: '' }).success).toBe(false);
    expect(
      webhookVerificationSchema.parse({ verification_status: 'SUCCESS' }),
    ).toEqual({ verification_status: 'SUCCESS' });
    expect(webhookVerificationSchema.safeParse({}).success).toBe(false);
  });

  test.each([
    {},
    { error_description: 'Client authentication failed' },
    {
      message: 'The request was rejected',
      details: [{ issue: 'INSTRUMENT_DECLINED' }, { description: 'Declined' }],
    },
  ])('an error can come with any part of its details', (response) => {
    expect(apiErrorResponseSchema.parse(response)).toEqual(response);
  });
});
