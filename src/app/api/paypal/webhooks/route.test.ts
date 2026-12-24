import { testApiHandler } from 'next-test-api-route-handler';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { InvalidWebhookSignatureError } from '@/features/payments/errors';
import { paymentService } from '@/features/payments/service';

import { POST } from './route';

vi.mock('server-only', () => ({}));
vi.mock('@/features/payments/service', () => ({
  paymentService: { processPayPalWebhook: vi.fn() },
}));

const signatureHeaders = {
  'paypal-auth-algo': 'SHA256withRSA',
  'paypal-cert-url': 'https://api.sandbox.paypal.com/certs/1',
  'paypal-transmission-id': 'transmission-1',
  'paypal-transmission-sig': 'signature-1',
  'paypal-transmission-time': '2026-12-24T12:00:00Z',
};
const webhookRequest = {
  method: 'POST',
  body: '{"id":  "WH-1"}',
  headers: signatureHeaders,
};

describe('PayPal webhook route', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(paymentService.processPayPalWebhook).mockResolvedValue(undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  test.each(Object.keys(signatureHeaders))(
    'never processes a request without the %s header',
    async (missingHeader) => {
      await testApiHandler({
        appHandler: { POST },
        test: async ({ fetch }) => {
          const response = await fetch({
            ...webhookRequest,
            headers: Object.fromEntries(
              Object.entries(signatureHeaders).filter(
                ([name]) => name !== missingHeader,
              ),
            ),
          });

          expect(response.status).toBe(400);
          expect(paymentService.processPayPalWebhook).not.toHaveBeenCalled();
        },
      });
    },
  );

  test('passes the raw body and the signature to the payment service', async () => {
    await testApiHandler({
      appHandler: { POST },
      test: async ({ fetch }) => {
        const response = await fetch(webhookRequest);

        expect(response.status).toBe(200);
        expect(await response.json()).toEqual({ received: true });
        expect(paymentService.processPayPalWebhook).toHaveBeenCalledWith(
          '{"id":  "WH-1"}',
          {
            authAlgorithm: 'SHA256withRSA',
            certificateUrl: 'https://api.sandbox.paypal.com/certs/1',
            transmissionId: 'transmission-1',
            transmissionSignature: 'signature-1',
            transmissionTime: '2026-12-24T12:00:00Z',
          },
        );
      },
    });
  });

  test.each([
    { error: new InvalidWebhookSignatureError(), status: 400 },
    { error: new Error('Database down'), status: 500 },
  ])(
    'answers $status so PayPal repeats the event',
    async ({ error, status }) => {
      vi.mocked(paymentService.processPayPalWebhook).mockRejectedValue(error);

      await testApiHandler({
        appHandler: { POST },
        test: async ({ fetch }) => {
          const response = await fetch(webhookRequest);

          expect(response.status).toBe(status);
        },
      });
    },
  );
});
