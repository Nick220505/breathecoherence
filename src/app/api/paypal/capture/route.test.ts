import { testApiHandler } from 'next-test-api-route-handler';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import type { CheckoutConfirmation } from '@/features/checkout/types';
import { OrderNotFoundError } from '@/features/orders/errors';
import {
  PaymentAccessDeniedError,
  PaymentAmountMismatchError,
  PaymentOrderNotFoundError,
  PayPalCaptureFailedError,
  PayPalPaymentDeclinedError,
} from '@/features/payments/errors';
import { paymentService } from '@/features/payments/service';
import { InsufficientStockError } from '@/features/products/errors';

import { POST } from './route';

vi.mock('@/features/payments/service', () => ({
  paymentService: { capturePayPalOrder: vi.fn() },
}));

const mockGetSession = vi.hoisted(() => vi.fn());

vi.mock('@/features/auth/service', () => ({
  authService: { getSession: mockGetSession },
}));

const confirmation: CheckoutConfirmation = {
  orderId: 'order-1',
  status: 'PAID',
  amountCents: 2125,
};

describe('PayPal Capture API Route', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetSession.mockResolvedValue({
      user: { id: 'user-1', role: 'CUSTOMER' },
    });
    vi.mocked(paymentService.capturePayPalOrder).mockResolvedValue(
      confirmation,
    );
  });

  test('captures the payment for an authenticated user', async () => {
    await testApiHandler({
      appHandler: { POST },
      url: '/api/paypal/capture?locale=es',
      test: async ({ fetch }) => {
        const response = await fetch({
          method: 'POST',
          body: JSON.stringify({ paypalOrderId: 'paypal-order-1' }),
        });

        expect(response.status).toBe(200);
        expect(await response.json()).toEqual(confirmation);
        expect(paymentService.capturePayPalOrder).toHaveBeenCalledWith(
          'paypal-order-1',
          { id: 'user-1', role: 'CUSTOMER' },
          'es',
        );
      },
    });
  });

  test('requires authentication', async () => {
    mockGetSession.mockResolvedValue(null);

    await testApiHandler({
      appHandler: { POST },
      test: async ({ fetch }) => {
        const response = await fetch({
          method: 'POST',
          body: JSON.stringify({ paypalOrderId: 'paypal-order-1' }),
        });

        expect(response.status).toBe(401);
        expect(paymentService.capturePayPalOrder).not.toHaveBeenCalled();
      },
    });
  });

  test.each(['../../v1/other', 'ORDER1/capture', 'ORDER1?x=1', 'A'.repeat(65)])(
    'rejects %s as a PayPal order id',
    async (paypalOrderId) => {
      await testApiHandler({
        appHandler: { POST },
        test: async ({ fetch }) => {
          const response = await fetch({
            method: 'POST',
            body: JSON.stringify({ paypalOrderId }),
          });

          expect(response.status).toBe(400);
          expect(paymentService.capturePayPalOrder).not.toHaveBeenCalled();
        },
      });
    },
  );

  test.each([
    [new PaymentOrderNotFoundError(), 404],
    [new PaymentAmountMismatchError(), 409],
    [new PayPalPaymentDeclinedError(), 402],
  ])('maps %s to its status', async (error, status) => {
    vi.mocked(paymentService.capturePayPalOrder).mockRejectedValue(error);

    await testApiHandler({
      appHandler: { POST },
      test: async ({ fetch }) => {
        const response = await fetch({
          method: 'POST',
          body: JSON.stringify({ paypalOrderId: 'paypal-order-1' }),
        });

        expect(response.status).toBe(status);
        const jsonResponse = await response.json();
        expect(jsonResponse.errorCode).toBe(error.name);
      },
    });
  });

  test('validates request body', async () => {
    await testApiHandler({
      appHandler: { POST },
      test: async ({ fetch }) => {
        const response = await fetch({
          method: 'POST',
          body: JSON.stringify({ paypalOrderId: '' }),
        });

        expect(response.status).toBe(400);
        const jsonResponse = await response.json();
        expect(jsonResponse).toHaveProperty('error');
        expect(jsonResponse).toHaveProperty('details');
        expect(paymentService.capturePayPalOrder).not.toHaveBeenCalled();
      },
    });
  });

  test('handles OrderNotFoundError', async () => {
    vi.mocked(paymentService.capturePayPalOrder).mockRejectedValue(
      new OrderNotFoundError(),
    );

    await testApiHandler({
      appHandler: { POST },
      test: async ({ fetch }) => {
        const response = await fetch({
          method: 'POST',
          body: JSON.stringify({ paypalOrderId: 'paypal-order-1' }),
        });

        expect(response.status).toBe(404);
        const jsonResponse = await response.json();
        expect(jsonResponse.errorCode).toBe('OrderNotFoundError');
      },
    });
  });

  test('handles PaymentAccessDeniedError', async () => {
    vi.mocked(paymentService.capturePayPalOrder).mockRejectedValue(
      new PaymentAccessDeniedError(),
    );

    await testApiHandler({
      appHandler: { POST },
      test: async ({ fetch }) => {
        const response = await fetch({
          method: 'POST',
          body: JSON.stringify({ paypalOrderId: 'paypal-order-1' }),
        });

        expect(response.status).toBe(403);
        const jsonResponse = await response.json();
        expect(jsonResponse.errorCode).toBe('PaymentAccessDeniedError');
      },
    });
  });

  test('handles InsufficientStockError', async () => {
    vi.mocked(paymentService.capturePayPalOrder).mockRejectedValue(
      new InsufficientStockError(),
    );

    await testApiHandler({
      appHandler: { POST },
      test: async ({ fetch }) => {
        const response = await fetch({
          method: 'POST',
          body: JSON.stringify({ paypalOrderId: 'paypal-order-1' }),
        });

        expect(response.status).toBe(409);
        const jsonResponse = await response.json();
        expect(jsonResponse.errorCode).toBe('InsufficientStockError');
      },
    });
  });

  test('handles PayPalCaptureFailedError', async () => {
    vi.mocked(paymentService.capturePayPalOrder).mockRejectedValue(
      new PayPalCaptureFailedError(),
    );

    await testApiHandler({
      appHandler: { POST },
      test: async ({ fetch }) => {
        const response = await fetch({
          method: 'POST',
          body: JSON.stringify({ paypalOrderId: 'paypal-order-1' }),
        });

        expect(response.status).toBe(502);
        const jsonResponse = await response.json();
        expect(jsonResponse.errorCode).toBe('PayPalCaptureFailedError');
      },
    });
  });

  test('handles generic service errors', async () => {
    vi.mocked(paymentService.capturePayPalOrder).mockRejectedValue(
      new Error('Unexpected error'),
    );

    await testApiHandler({
      appHandler: { POST },
      test: async ({ fetch }) => {
        const response = await fetch({
          method: 'POST',
          body: JSON.stringify({ paypalOrderId: 'paypal-order-1' }),
        });

        expect(response.status).toBe(500);
        const jsonResponse = await response.json();
        expect(jsonResponse).toHaveProperty('error');
      },
    });
  });
});
