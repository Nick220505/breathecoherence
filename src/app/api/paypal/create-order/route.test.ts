import { testApiHandler } from 'next-test-api-route-handler';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { BotDetectedError } from '@/features/bot-check/errors';
import { PayPalPaymentCreationFailedError } from '@/features/checkout/errors';
import { checkoutService } from '@/features/checkout/service';
import { CheckoutTotalChangedError } from '@/features/orders/errors';
import {
  ProductNotFoundError,
  InsufficientStockError,
  ProductBaseRequiredError,
} from '@/features/products/errors';
import { TooManyRequestsError } from '@/features/request-limits/errors';
import {
  TaxAddressNotFoundError,
  TaxCalculationFailedError,
} from '@/features/taxes/errors';

import { POST } from './route';

vi.mock('@/features/checkout/service', () => ({
  checkoutService: { createPayPalPayment: vi.fn() },
}));

const mockGetSession = vi.hoisted(() => vi.fn());

vi.mock('@/features/auth/service', () => ({
  authService: { getSession: mockGetSession },
}));

const validBody = {
  totalCents: 10_600,
  items: [
    {
      id: 'prod-1',
      quantity: 2,
    },
  ],
  shippingDetails: {
    name: 'John Doe',
    email: 'john@example.com',
    address: '123 Main St',
    city: 'New York',
    state: 'NY',
    postalCode: '10001',
  },
};

describe('PayPal Create Order API Route', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetSession.mockResolvedValue({
      user: { id: 'user-1', role: 'CUSTOMER' },
    });
    vi.mocked(checkoutService.createPayPalPayment).mockResolvedValue({
      paypalOrderId: 'paypal-order-1',
    });
  });

  test('creates a PayPal order for an authenticated user', async () => {
    await testApiHandler({
      appHandler: { POST },
      test: async ({ fetch }) => {
        const response = await fetch({
          method: 'POST',
          body: JSON.stringify(validBody),
        });

        expect(response.status).toBe(200);
        const jsonResponse = await response.json();
        expect(jsonResponse).toHaveProperty('paypalOrderId');
        expect(jsonResponse.paypalOrderId).toBe('paypal-order-1');
        expect(checkoutService.createPayPalPayment).toHaveBeenCalledWith(
          'user-1',
          expect.objectContaining({
            totalCents: 10_600,
            items: expect.any(Array),
            shippingDetails: expect.any(Object),
          }),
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
          body: JSON.stringify(validBody),
        });

        expect(response.status).toBe(401);
        expect(checkoutService.createPayPalPayment).not.toHaveBeenCalled();
      },
    });
  });

  test.each([
    { address: '' },
    { city: '' },
    { state: '' },
    { postalCode: '1' },
  ])('requires complete delivery details: %o', async (details) => {
    await testApiHandler({
      appHandler: { POST },
      test: async ({ fetch }) => {
        const response = await fetch({
          method: 'POST',
          body: JSON.stringify({
            ...validBody,
            shippingDetails: { ...validBody.shippingDetails, ...details },
          }),
        });

        expect(response.status).toBe(400);
        expect(checkoutService.createPayPalPayment).not.toHaveBeenCalled();
      },
    });
  });

  test('validates request body - invalid email', async () => {
    await testApiHandler({
      appHandler: { POST },
      test: async ({ fetch }) => {
        const response = await fetch({
          method: 'POST',
          body: JSON.stringify({
            ...validBody,
            shippingDetails: {
              ...validBody.shippingDetails,
              email: 'invalid-email',
            },
          }),
        });

        expect(response.status).toBe(400);
        const jsonResponse = await response.json();
        expect(jsonResponse).toHaveProperty('error');
        expect(jsonResponse).toHaveProperty('details');
        expect(checkoutService.createPayPalPayment).not.toHaveBeenCalled();
      },
    });
  });

  test('validates request body - empty items array', async () => {
    await testApiHandler({
      appHandler: { POST },
      test: async ({ fetch }) => {
        const response = await fetch({
          method: 'POST',
          body: JSON.stringify({ ...validBody, items: [] }),
        });

        expect(response.status).toBe(400);
        expect(checkoutService.createPayPalPayment).not.toHaveBeenCalled();
      },
    });
  });

  test('handles ProductNotFoundError', async () => {
    vi.mocked(checkoutService.createPayPalPayment).mockRejectedValue(
      new ProductNotFoundError(),
    );

    await testApiHandler({
      appHandler: { POST },
      test: async ({ fetch }) => {
        const response = await fetch({
          method: 'POST',
          body: JSON.stringify(validBody),
        });

        expect(response.status).toBe(404);
        const jsonResponse = await response.json();
        expect(jsonResponse.errorCode).toBe('ProductNotFoundError');
      },
    });
  });

  test('handles InsufficientStockError', async () => {
    vi.mocked(checkoutService.createPayPalPayment).mockRejectedValue(
      new InsufficientStockError(),
    );

    await testApiHandler({
      appHandler: { POST },
      test: async ({ fetch }) => {
        const response = await fetch({
          method: 'POST',
          body: JSON.stringify(validBody),
        });

        expect(response.status).toBe(409);
        const jsonResponse = await response.json();
        expect(jsonResponse.errorCode).toBe('InsufficientStockError');
      },
    });
  });

  test('handles PayPalPaymentCreationFailedError', async () => {
    vi.mocked(checkoutService.createPayPalPayment).mockRejectedValue(
      new PayPalPaymentCreationFailedError(),
    );

    await testApiHandler({
      appHandler: { POST },
      test: async ({ fetch }) => {
        const response = await fetch({
          method: 'POST',
          body: JSON.stringify(validBody),
        });

        expect(response.status).toBe(502);
        const jsonResponse = await response.json();
        expect(jsonResponse.errorCode).toBe('PayPalPaymentCreationFailedError');
      },
    });
  });

  test('handles generic service errors', async () => {
    vi.mocked(checkoutService.createPayPalPayment).mockRejectedValue(
      new Error('Unexpected error'),
    );

    await testApiHandler({
      appHandler: { POST },
      test: async ({ fetch }) => {
        const response = await fetch({
          method: 'POST',
          body: JSON.stringify(validBody),
        });

        expect(response.status).toBe(500);
        const jsonResponse = await response.json();
        expect(jsonResponse).toHaveProperty('error');
      },
    });
  });

  test.each([
    [new CheckoutTotalChangedError(), 409],
    [new ProductBaseRequiredError(), 400],
    [new TaxAddressNotFoundError(), 400],
    [new TaxCalculationFailedError(), 502],
    [new TooManyRequestsError(), 429],
    [new BotDetectedError(), 403],
  ])('explains %s with status %i', async (error, status) => {
    vi.mocked(checkoutService.createPayPalPayment).mockRejectedValue(error);

    await testApiHandler({
      appHandler: { POST },
      test: async ({ fetch }) => {
        const response = await fetch({
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(validBody),
        });

        expect(response.status).toBe(status);
        expect((await response.json()).errorCode).toBe(error.name);
      },
    });
  });
});
