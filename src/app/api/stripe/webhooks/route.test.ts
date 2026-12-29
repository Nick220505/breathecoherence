import { testApiHandler } from 'next-test-api-route-handler';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { InvalidWebhookSignatureError } from '@/features/payments/errors';
import { paymentService } from '@/features/payments/service';

import { POST } from './route';

const mockHeaders = vi.hoisted(() => vi.fn());

vi.mock('server-only', () => ({}));
vi.mock('next/headers', () => ({ headers: mockHeaders }));
vi.mock('@/features/payments/service', () => ({
  paymentService: { processWebhook: vi.fn() },
}));

const signatureHeaders = {
  get: (key: string) => (key === 'stripe-signature' ? 'test-signature' : null),
};

describe('Stripe webhook route', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockHeaders.mockResolvedValue(signatureHeaders);
    vi.mocked(paymentService.processWebhook).mockResolvedValue(undefined);
  });

  test('returns 400 and never processes when the signature header is missing', async () => {
    mockHeaders.mockResolvedValue({ get: () => null });

    await testApiHandler({
      appHandler: { POST },
      test: async ({ fetch }) => {
        const response = await fetch({ method: 'POST', body: '{}' });
        expect(response.status).toBe(400);
        expect(await response.json()).toEqual({
          error: 'Missing stripe-signature header',
        });
        expect(paymentService.processWebhook).not.toHaveBeenCalled();
      },
    });
  });

  test('returns 400 when the signature is invalid', async () => {
    vi.mocked(paymentService.processWebhook).mockRejectedValue(
      new InvalidWebhookSignatureError(),
    );

    await testApiHandler({
      appHandler: { POST },
      test: async ({ fetch }) => {
        const response = await fetch({ method: 'POST', body: '{}' });
        expect(response.status).toBe(400);
        expect(await response.json()).toEqual({
          error: 'Webhook signature verification failed',
          errorCode: 'InvalidWebhookSignatureError',
        });
      },
    });
  });

  test('passes the raw body and signature to the payment service', async () => {
    await testApiHandler({
      appHandler: { POST },
      test: async ({ fetch }) => {
        const response = await fetch({ method: 'POST', body: '{"id":"evt"}' });
        expect(response.status).toBe(200);
        expect(await response.json()).toEqual({ received: true });
        expect(paymentService.processWebhook).toHaveBeenCalledWith(
          '{"id":"evt"}',
          'test-signature',
        );
      },
    });
  });

  test('returns 500 so Stripe retries when processing fails unexpectedly', async () => {
    vi.mocked(paymentService.processWebhook).mockRejectedValue(
      new Error('Database exploded'),
    );
    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});

    await testApiHandler({
      appHandler: { POST },
      test: async ({ fetch }) => {
        const response = await fetch({ method: 'POST', body: '{}' });
        expect(response.status).toBe(500);
        expect(await response.json()).toEqual({
          error: 'Error processing webhook',
        });
      },
    });

    consoleErrorSpy.mockRestore();
  });
});
