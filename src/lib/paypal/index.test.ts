import { createHmac } from 'node:crypto';

import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

const fetchMock = vi.hoisted(() => vi.fn());

vi.mock('server-only', () => ({}));
vi.stubGlobal('fetch', fetchMock);

const ENV: Record<string, string> = {
  NEXT_PUBLIC_PAYPAL_CLIENT_ID: 'test-client-id',
  PAYPAL_CLIENT_SECRET: 'test-client-secret',
};

const SANDBOX_BASE = 'https://api-m.sandbox.paypal.com';
const LIVE_BASE = 'https://api-m.paypal.com';

const tokenResponse = () =>
  Response.json({ access_token: 'token-1', expires_in: 28800 });

const orderInput = {
  items: [{ name: 'Pendant', quantity: 2, priceCents: 1000 }],
  subtotalCents: 2000,
  taxCents: 119,
  amountCents: 2119,
  orderId: 'order-1',
  customerEmail: 'john@example.com',
  customerName: 'John Doe',
  customerAddress: '1 Main Street',
  customerCity: 'Springfield',
  customerState: 'IL',
  customerZipCode: '62701',
};

const signReference = (orderId: string, paypalOrderId: string) =>
  `${orderId}.${createHmac('sha256', 'test-client-secret')
    .update(`${orderId}:${paypalOrderId}`)
    .digest('base64url')}`;

const mockPayPalApi = (handler: (url: string) => Response) => {
  fetchMock.mockImplementation(async (url: string) =>
    url.includes('/oauth2/token') ? tokenResponse() : handler(url),
  );
};

beforeEach(() => {
  vi.resetModules();
  fetchMock.mockReset();
  for (const [key, value] of Object.entries(ENV)) {
    vi.stubEnv(key, value);
  }
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('paypal environment validation', () => {
  test.each(['NEXT_PUBLIC_PAYPAL_CLIENT_ID', 'PAYPAL_CLIENT_SECRET'])(
    'throws when %s is missing',
    async (envVar) => {
      vi.stubEnv(envVar, '');

      await expect(import('./index')).rejects.toThrow(
        `Missing ${envVar} environment variable`,
      );
    },
  );
});

describe('paypal.createOrder', () => {
  test('fetches an access token and creates the order on the sandbox', async () => {
    mockPayPalApi(() => Response.json({ id: 'paypal-order-1' }));
    const { paypal } = await import('./index');

    const paypalOrderId = await paypal.createOrder(orderInput);

    expect(paypalOrderId).toBe('paypal-order-1');

    const credentials = Buffer.from(
      'test-client-id:test-client-secret',
    ).toString('base64');
    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      `${SANDBOX_BASE}/v1/oauth2/token`,
      expect.objectContaining({
        method: 'POST',
        headers: {
          Authorization: `Basic ${credentials}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
      }),
    );

    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      `${SANDBOX_BASE}/v2/checkout/orders`,
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          Authorization: 'Bearer token-1',
          'PayPal-Request-Id': 'checkout-paypal-order-1',
        }),
      }),
    );

    const orderInit = fetchMock.mock.calls[1][1];
    expect(JSON.parse(orderInit.body)).toEqual({
      intent: 'CAPTURE',
      purchase_units: [
        {
          amount: {
            currency_code: 'USD',
            value: '21.19',
            breakdown: {
              item_total: { currency_code: 'USD', value: '20.00' },
              tax_total: { currency_code: 'USD', value: '1.19' },
            },
          },
          items: [
            {
              name: 'Pendant',
              quantity: '2',
              unit_amount: { currency_code: 'USD', value: '10.00' },
            },
          ],
          shipping: {
            name: { full_name: 'John Doe' },
            address: {
              address_line_1: '1 Main Street',
              admin_area_1: 'IL',
              admin_area_2: 'Springfield',
              postal_code: '62701',
              country_code: 'US',
            },
          },
          custom_id: 'order-1',
          invoice_id: 'order-1',
        },
      ],
      payment_source: {
        paypal: {
          email_address: 'john@example.com',
          experience_context: {
            shipping_preference: 'SET_PROVIDED_ADDRESS',
            user_action: 'PAY_NOW',
          },
        },
      },
    });
  });

  test('targets the live API base when PAYPAL_ENV is "live"', async () => {
    mockPayPalApi(() => Response.json({ id: 'paypal-order-1' }));
    vi.stubEnv('PAYPAL_ENV', 'live');
    const { paypal } = await import('./index');

    await paypal.createOrder(orderInput);

    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      `${LIVE_BASE}/v2/checkout/orders`,
      expect.anything(),
    );
  });

  test('limits how long every request can take', async () => {
    mockPayPalApi(() => Response.json({ id: 'paypal-order-1' }));
    const { paypal } = await import('./index');

    await paypal.createOrder(orderInput);

    expect(fetchMock).toHaveBeenCalledTimes(3);
    for (const [, options] of fetchMock.mock.calls)
      expect(options.signal).toBeInstanceOf(AbortSignal);
  });

  test('reports a request that was cut while the answer was arriving', async () => {
    mockPayPalApi(
      () =>
        new Response(
          new ReadableStream({
            start: (controller) =>
              controller.error(new DOMException('Timed out', 'TimeoutError')),
          }),
        ),
    );
    const { paypal } = await import('./index');

    await expect(paypal.createOrder(orderInput)).rejects.toMatchObject({
      name: 'PayPalApiError',
      isRejection: false,
    });
  });

  test('caches the access token across requests', async () => {
    mockPayPalApi(() => Response.json({ id: 'paypal-order-1' }));
    const { paypal } = await import('./index');

    await paypal.createOrder(orderInput);
    await paypal.createOrder(orderInput);

    const tokenCalls = fetchMock.mock.calls.filter(([url]) =>
      String(url).includes('/oauth2/token'),
    );
    expect(tokenCalls).toHaveLength(1);
    expect(fetchMock.mock.calls).toHaveLength(5);
  });

  test('surfaces the PayPal error message', async () => {
    mockPayPalApi(() =>
      Response.json({ message: 'Invalid request' }, { status: 400 }),
    );
    const { paypal } = await import('./index');

    await expect(paypal.createOrder(orderInput)).rejects.toThrow(
      'PayPal API error (status 400): Invalid request',
    );
  });

  test('rejects an unexpected create response shape', async () => {
    mockPayPalApi(() => Response.json({ unexpected: true }));
    const { paypal } = await import('./index');

    await expect(paypal.createOrder(orderInput)).rejects.toThrow(
      'Unexpected PayPal create order response shape',
    );
  });
});

describe('paypal order reference', () => {
  test('signs the reference with the PayPal order id after creating it', async () => {
    mockPayPalApi(() => Response.json({ id: 'paypal-order-1' }));
    const { paypal } = await import('./index');

    await paypal.createOrder(orderInput);

    expect(fetchMock).toHaveBeenNthCalledWith(
      3,
      `${SANDBOX_BASE}/v2/checkout/orders/paypal-order-1`,
      expect.objectContaining({
        method: 'PATCH',
        body: JSON.stringify([
          {
            op: 'replace',
            path: "/purchase_units/@reference_id=='default'/custom_id",
            value: signReference('order-1', 'paypal-order-1'),
          },
        ]),
      }),
    );
  });

  test('fails the creation when the reference cannot be saved', async () => {
    fetchMock.mockImplementation(async (url: string, init: RequestInit) => {
      if (url.includes('/oauth2/token')) return tokenResponse();
      return init.method === 'PATCH'
        ? Response.json({ message: 'Down' }, { status: 503 })
        : Response.json({ id: 'paypal-order-1' });
    });
    const { paypal } = await import('./index');

    await expect(paypal.createOrder(orderInput)).rejects.toThrow('Down');
  });

  test.each([
    ['without a signature', 'order-1'],
    ['with a wrong signature', 'order-1.wrong'],
    [
      'signed for another PayPal order',
      signReference('order-1', 'paypal-order-2'),
    ],
    [
      'signed for another order',
      signReference('order-2', 'paypal-order-1').replace('order-2', 'order-1'),
    ],
    ['with only a signature', signReference('', 'paypal-order-1')],
    ['missing', undefined],
  ])('ignores a reference %s', async (_name, customId) => {
    mockPayPalApi(() =>
      Response.json({
        id: 'paypal-order-1',
        status: 'APPROVED',
        purchase_units: [{ custom_id: customId }],
      }),
    );
    const { paypal } = await import('./index');

    const order = await paypal.getOrder('paypal-order-1');

    expect(order.orderId).toBeUndefined();
  });
});

describe('paypal.getOrder', () => {
  test('exposes the custom id and payer information', async () => {
    mockPayPalApi(() =>
      Response.json({
        id: 'paypal-order-1',
        status: 'APPROVED',
        purchase_units: [
          {
            custom_id: signReference('order-1', 'paypal-order-1'),
            amount: { currency_code: 'USD', value: '21.19' },
          },
        ],
        payer: {
          email_address: 'john@example.com',
          name: { given_name: 'John Doe' },
          address: {
            address_line_1: '1 Main Street',
            admin_area_1: 'IL',
            admin_area_2: 'Springfield',
            postal_code: '62701',
          },
        },
      }),
    );
    const { paypal } = await import('./index');

    const order = await paypal.getOrder('paypal-order-1');

    expect(order).toEqual({
      id: 'paypal-order-1',
      status: 'APPROVED',
      orderId: 'order-1',
      amountCents: 2119,
      currency: 'USD',
      payerEmail: 'john@example.com',
      payerName: 'John Doe',
      payerAddress: {
        address: '1 Main Street',
        city: 'Springfield',
        state: 'IL',
        zipCode: '62701',
      },
    });
  });

  test('tolerates a missing payer', async () => {
    mockPayPalApi(() =>
      Response.json({
        id: 'paypal-order-1',
        status: 'APPROVED',
        purchase_units: [
          { custom_id: signReference('order-1', 'paypal-order-1') },
        ],
      }),
    );
    const { paypal } = await import('./index');

    const order = await paypal.getOrder('paypal-order-1');

    expect(order.payerEmail).toBeUndefined();
    expect(order.payerAddress).toBeUndefined();
  });
});

describe('paypal.captureOrder', () => {
  test('posts the capture with an idempotent request id', async () => {
    mockPayPalApi(() =>
      Response.json({
        id: 'paypal-order-1',
        status: 'COMPLETED',
        purchase_units: [
          { custom_id: signReference('order-1', 'paypal-order-1') },
        ],
      }),
    );
    const { paypal } = await import('./index');

    const order = await paypal.captureOrder(
      'paypal-order-1',
      'paypal-capture-order-1',
    );

    expect(order.status).toBe('COMPLETED');
    expect(order.orderId).toBe('order-1');
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      `${SANDBOX_BASE}/v2/checkout/orders/paypal-order-1/capture`,
      expect.objectContaining({
        method: 'POST',
        body: '{}',
        headers: expect.objectContaining({
          'PayPal-Request-Id': 'paypal-capture-order-1',
        }),
      }),
    );
  });
});

describe('paypal refunds', () => {
  const refundInput = {
    captureId: 'capture-1',
    amountCents: 1050,
    refundId: 'refund-1',
    paypalRequestId: 'refund-refund-1-1',
  };

  test('reads the capture that a refund needs', async () => {
    mockPayPalApi(() =>
      Response.json({
        id: 'paypal-order-1',
        status: 'COMPLETED',
        purchase_units: [
          {
            custom_id: 'order-1',
            payments: {
              captures: [
                {
                  id: 'capture-1',
                  status: 'COMPLETED',
                  amount: { currency_code: 'USD', value: '21.19' },
                },
              ],
            },
          },
        ],
      }),
    );
    const { paypal } = await import('./index');

    const order = await paypal.getOrder('paypal-order-1');

    expect(order.capture).toEqual({
      id: 'capture-1',
      status: 'COMPLETED',
      isDeclined: false,
      amountCents: 2119,
    });
  });

  test.each([
    { status: 422, issue: 'INSTRUMENT_DECLINED', isDecline: true },
    { status: 422, issue: 'ORDER_ALREADY_CAPTURED', isDecline: false },
    { status: 500, issue: 'INSTRUMENT_DECLINED', isDecline: false },
  ])(
    'tells whether $issue with status $status is a declined payment',
    async ({ status, issue, isDecline }) => {
      mockPayPalApi(() => Response.json({ details: [{ issue }] }, { status }));
      const { paypal } = await import('./index');

      await expect(
        paypal.captureOrder('paypal-order-1', 'paypal-capture-order-1'),
      ).rejects.toMatchObject({ name: 'PayPalApiError', isDecline });
    },
  );

  test('reads a declined capture inside a successful answer', async () => {
    mockPayPalApi(() =>
      Response.json({
        id: 'paypal-order-1',
        status: 'COMPLETED',
        purchase_units: [
          {
            payments: {
              captures: [
                {
                  id: 'capture-1',
                  status: 'DECLINED',
                  amount: { currency_code: 'USD', value: '21.19' },
                },
              ],
            },
          },
        ],
      }),
    );
    const { paypal } = await import('./index');

    const order = await paypal.captureOrder(
      'paypal-order-1',
      'paypal-capture-order-1',
    );

    expect(order.capture?.isDeclined).toBe(true);
  });

  test('refunds part of a capture once per request id', async () => {
    mockPayPalApi(() =>
      Response.json({ id: 'paypal-refund-1', status: 'COMPLETED' }),
    );
    const { paypal } = await import('./index');

    await expect(paypal.refundCapture(refundInput)).resolves.toEqual({
      id: 'paypal-refund-1',
      status: 'COMPLETED',
    });
    expect(fetchMock).toHaveBeenLastCalledWith(
      `${SANDBOX_BASE}/v2/payments/captures/capture-1/refund`,
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          amount: { currency_code: 'USD', value: '10.50' },
          custom_id: 'refund-1',
        }),
        headers: expect.objectContaining({
          'PayPal-Request-Id': 'refund-refund-1-1',
        }),
      }),
    );
  });

  test.each([
    { status: 422, isRejection: true },
    { status: 409, isRejection: false },
    { status: 429, isRejection: false },
    { status: 500, isRejection: false },
  ])(
    'tells a definite rejection from a failure to repeat: $status',
    async ({ status, isRejection }) => {
      mockPayPalApi(() =>
        Response.json(
          {
            message: 'The requested action could not be performed.',
            details: [
              {
                issue: 'REFUND_AMOUNT_EXCEEDED',
                description: 'The refund amount is too high.',
              },
            ],
          },
          { status },
        ),
      );
      const { paypal } = await import('./index');

      await expect(paypal.refundCapture(refundInput)).rejects.toMatchObject({
        name: 'PayPalApiError',
        isRejection,
        reason: 'The refund amount is too high.',
      });
    },
  );
});

describe('paypal.isWebhookAuthentic', () => {
  const webhookInput = {
    webhookId: 'webhook-1',
    body: '{"id": "WH-1",  "amount": 10.50}',
    authAlgorithm: 'SHA256withRSA',
    certificateUrl: 'https://api.sandbox.paypal.com/certs/1',
    transmissionId: 'transmission-1',
    transmissionSignature: 'signature-1',
    transmissionTime: '2026-12-24T12:00:00Z',
  };

  test.each([
    { verificationStatus: 'SUCCESS', isAuthentic: true },
    { verificationStatus: 'FAILURE', isAuthentic: false },
  ])(
    'follows the answer of PayPal: $verificationStatus',
    async ({ verificationStatus, isAuthentic }) => {
      mockPayPalApi(() =>
        Response.json({ verification_status: verificationStatus }),
      );
      const { paypal } = await import('./index');

      await expect(paypal.isWebhookAuthentic(webhookInput)).resolves.toBe(
        isAuthentic,
      );
    },
  );

  test('sends the event back exactly as it arrived', async () => {
    mockPayPalApi(() => Response.json({ verification_status: 'SUCCESS' }));
    const { paypal } = await import('./index');

    await paypal.isWebhookAuthentic(webhookInput);

    expect(fetchMock).toHaveBeenLastCalledWith(
      `${SANDBOX_BASE}/v1/notifications/verify-webhook-signature`,
      expect.objectContaining({
        method: 'POST',
        body: `{"auth_algo":"SHA256withRSA","cert_url":"https://api.sandbox.paypal.com/certs/1","transmission_id":"transmission-1","transmission_sig":"signature-1","transmission_time":"2026-12-24T12:00:00Z","webhook_id":"webhook-1","webhook_event":${webhookInput.body}}`,
      }),
    );
  });

  test.each(['', 'not json', '{}, "webhook_id": "another-webhook"'])(
    'rejects a body that is not one JSON value without asking PayPal: %s',
    async (body) => {
      const { paypal } = await import('./index');

      await expect(
        paypal.isWebhookAuthentic({ ...webhookInput, body }),
      ).resolves.toBe(false);
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );

  test('does not take an unknown answer for a rejection', async () => {
    mockPayPalApi(() => Response.json({}));
    const { paypal } = await import('./index');

    await expect(paypal.isWebhookAuthentic(webhookInput)).rejects.toThrow(
      'Unexpected PayPal webhook verification response shape',
    );
  });
});

describe('paypal error handling', () => {
  test('wraps network failures', async () => {
    mockPayPalApi(() => {
      throw new Error('down');
    });
    const { paypal } = await import('./index');

    await expect(paypal.createOrder(orderInput)).rejects.toThrow(
      'Failed to reach the PayPal API',
    );
  });

  test('wraps a failed access token request', async () => {
    fetchMock.mockResolvedValue(Response.json({}, { status: 400 }));
    const { paypal } = await import('./index');

    await expect(paypal.createOrder(orderInput)).rejects.toThrow(
      'Failed to obtain a PayPal access token (status 400)',
    );
  });
});
