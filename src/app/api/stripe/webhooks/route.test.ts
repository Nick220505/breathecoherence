import { beforeEach, describe, expect, test, vi } from 'vitest';
import { testApiHandler } from 'next-test-api-route-handler';

import { POST } from './route';

const mockConstructEvent = vi.hoisted(() => vi.fn());
const mockHeaders = vi.hoisted(() => vi.fn());
const mockHandleSucceeded = vi.hoisted(() => vi.fn());
const mockHandleFailed = vi.hoisted(() => vi.fn());

vi.mock('server-only', () => ({}));

vi.mock('stripe', () => ({
  default: class StripeMock {
    webhooks = { constructEvent: mockConstructEvent };
  },
}));

vi.mock('next/headers', () => ({ headers: mockHeaders }));

vi.mock('./stripe-handlers', () => ({
  handlePaymentIntentSucceeded: mockHandleSucceeded,
  handlePaymentIntentFailed: mockHandleFailed,
}));

const signatureHeaders = {
  get: (key: string) => (key === 'stripe-signature' ? 'test-signature' : null),
};

const buildEvent = (type: string) => ({
  id: 'evt_1',
  type,
  data: { object: { id: 'pi_123', metadata: { orderId: 'order-1' } } },
});

describe('Stripe webhook route', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockHeaders.mockResolvedValue(signatureHeaders);
    mockHandleSucceeded.mockResolvedValue(true);
    mockHandleFailed.mockResolvedValue(true);
  });

  test('returns 400 and never verifies when the signature header is missing', async () => {
    mockHeaders.mockResolvedValue({ get: () => null });

    await testApiHandler({
      appHandler: { POST },
      test: async ({ fetch }) => {
        const response = await fetch({ method: 'POST', body: '{}' });
        expect(response.status).toBe(400);
        expect(await response.json()).toEqual({
          error: 'Missing stripe-signature header',
        });
        expect(mockConstructEvent).not.toHaveBeenCalled();
        expect(mockHandleSucceeded).not.toHaveBeenCalled();
      },
    });
  });

  test('returns 400 and does not dispatch when the signature is invalid', async () => {
    mockConstructEvent.mockImplementation(() => {
      throw new Error('No signatures found matching the expected signature');
    });
    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});

    await testApiHandler({
      appHandler: { POST },
      test: async ({ fetch }) => {
        const response = await fetch({ method: 'POST', body: '{}' });
        expect(response.status).toBe(400);
        expect(await response.json()).toEqual({
          error: 'Webhook signature verification failed',
        });
        expect(mockHandleSucceeded).not.toHaveBeenCalled();
        expect(mockHandleFailed).not.toHaveBeenCalled();
      },
    });

    consoleErrorSpy.mockRestore();
  });

  test('dispatches payment_intent.succeeded once', async () => {
    const event = buildEvent('payment_intent.succeeded');
    mockConstructEvent.mockReturnValue(event);

    await testApiHandler({
      appHandler: { POST },
      test: async ({ fetch }) => {
        const response = await fetch({ method: 'POST', body: '{}' });
        expect(response.status).toBe(200);
        expect(await response.json()).toEqual({ received: true });
        expect(mockHandleSucceeded).toHaveBeenCalledTimes(1);
        expect(mockHandleSucceeded).toHaveBeenCalledWith(event.data.object);
        expect(mockHandleFailed).not.toHaveBeenCalled();
      },
    });
  });

  test('dispatches payment_intent.payment_failed once', async () => {
    const event = buildEvent('payment_intent.payment_failed');
    mockConstructEvent.mockReturnValue(event);

    await testApiHandler({
      appHandler: { POST },
      test: async ({ fetch }) => {
        const response = await fetch({ method: 'POST', body: '{}' });
        expect(response.status).toBe(200);
        expect(mockHandleFailed).toHaveBeenCalledTimes(1);
        expect(mockHandleFailed).toHaveBeenCalledWith(event.data.object);
        expect(mockHandleSucceeded).not.toHaveBeenCalled();
      },
    });
  });

  test('acknowledges unknown event types without dispatching', async () => {
    mockConstructEvent.mockReturnValue(buildEvent('charge.refunded'));

    await testApiHandler({
      appHandler: { POST },
      test: async ({ fetch }) => {
        const response = await fetch({ method: 'POST', body: '{}' });
        expect(response.status).toBe(200);
        expect(await response.json()).toEqual({ received: true });
        expect(mockHandleSucceeded).not.toHaveBeenCalled();
        expect(mockHandleFailed).not.toHaveBeenCalled();
      },
    });
  });

  test('returns 500 when the request cannot be read at all', async () => {
    mockHeaders.mockRejectedValue(new Error('No request context'));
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
