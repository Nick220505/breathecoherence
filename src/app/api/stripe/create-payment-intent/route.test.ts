import { testApiHandler } from 'next-test-api-route-handler';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { PaymentIntentCreationFailedError } from '@/features/checkout/errors';
import { checkoutService } from '@/features/checkout/service';
import {
  ProductNotFoundError,
  InsufficientStockError,
} from '@/features/products/errors';

import { POST } from './route';

vi.mock('@/features/checkout/service', () => ({
  checkoutService: { createCardPayment: vi.fn() },
}));

const mockGetSession = vi.hoisted(() => vi.fn());

vi.mock('@/features/auth/service', () => ({
  authService: { getSession: mockGetSession },
}));

describe('Stripe Create Payment Intent API Route', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetSession.mockResolvedValue({
      user: { id: 'user-1', role: 'CUSTOMER' },
    });
    vi.mocked(checkoutService.createCardPayment).mockResolvedValue({
      clientSecret: 'pi_test_secret',
      orderId: 'order-1',
    });
  });

  test('creates payment intent with authenticated user', async () => {
    await testApiHandler({
      appHandler: { POST },
      url: '/api/stripe/create-payment-intent?locale=es',
      test: async ({ fetch }) => {
        const response = await fetch({
          method: 'POST',
          body: JSON.stringify({
            amountCents: 10_000,
            items: [
              {
                id: 'prod-1',
                name: 'Product 1',
                priceCents: 5_000,
                quantity: 2,
              },
            ],
            shippingDetails: {
              name: 'John Doe',
              email: 'john@example.com',
              address: '123 Main St',
              city: 'New York',
              state: 'NY',
              zipCode: '10001',
            },
          }),
        });

        expect(response.status).toBe(200);
        const json = await response.json();
        expect(json).toHaveProperty('clientSecret');
        expect(checkoutService.createCardPayment).toHaveBeenCalledWith(
          'user-1',
          expect.objectContaining({
            amountCents: 10_000,
            items: expect.any(Array),
            shippingDetails: expect.any(Object),
          }),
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
          body: JSON.stringify({
            amountCents: 10_000,
            items: [
              {
                id: 'prod-1',
                name: 'Product 1',
                priceCents: 5_000,
                quantity: 2,
              },
            ],
            shippingDetails: {
              name: 'John Doe',
              email: 'john@example.com',
              address: '123 Main St',
              city: 'New York',
              state: 'NY',
              zipCode: '10001',
            },
          }),
        });

        expect(response.status).toBe(401);
        expect(checkoutService.createCardPayment).not.toHaveBeenCalled();
      },
    });
  });

  test('validates request body - negative amount', async () => {
    await testApiHandler({
      appHandler: { POST },
      test: async ({ fetch }) => {
        const response = await fetch({
          method: 'POST',
          body: JSON.stringify({
            amount: -100,
            items: [
              {
                id: 'prod-1',
                name: 'Product 1',
                priceCents: 5_000,
                quantity: 2,
              },
            ],
            shippingDetails: {
              name: 'John Doe',
              email: 'john@example.com',
              address: '123 Main St',
              city: 'New York',
              state: 'NY',
              zipCode: '10001',
            },
          }),
        });

        expect(response.status).toBe(400);
        const json = await response.json();
        expect(json).toHaveProperty('error');
        expect(json).toHaveProperty('details');
        expect(checkoutService.createCardPayment).not.toHaveBeenCalled();
      },
    });
  });

  test('validates request body - empty items array', async () => {
    await testApiHandler({
      appHandler: { POST },
      test: async ({ fetch }) => {
        const response = await fetch({
          method: 'POST',
          body: JSON.stringify({
            amountCents: 10_000,
            items: [],
            shippingDetails: {
              name: 'John Doe',
              email: 'john@example.com',
              address: '123 Main St',
              city: 'New York',
              state: 'NY',
              zipCode: '10001',
            },
          }),
        });

        expect(response.status).toBe(400);
        const json = await response.json();
        expect(json).toHaveProperty('error');
        expect(json).toHaveProperty('details');
        expect(checkoutService.createCardPayment).not.toHaveBeenCalled();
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
            amountCents: 10_000,
            items: [
              {
                id: 'prod-1',
                name: 'Product 1',
                priceCents: 5_000,
                quantity: 2,
              },
            ],
            shippingDetails: {
              name: 'John Doe',
              email: 'invalid-email',
              address: '123 Main St',
              city: 'New York',
              state: 'NY',
              zipCode: '10001',
            },
          }),
        });

        expect(response.status).toBe(400);
        const json = await response.json();
        expect(json).toHaveProperty('error');
        expect(json).toHaveProperty('details');
        expect(checkoutService.createCardPayment).not.toHaveBeenCalled();
      },
    });
  });

  test('handles ProductNotFoundError', async () => {
    vi.mocked(checkoutService.createCardPayment).mockRejectedValue(
      new ProductNotFoundError(),
    );

    await testApiHandler({
      appHandler: { POST },
      test: async ({ fetch }) => {
        const response = await fetch({
          method: 'POST',
          body: JSON.stringify({
            amountCents: 10_000,
            items: [
              {
                id: 'prod-1',
                name: 'Product 1',
                priceCents: 5_000,
                quantity: 2,
              },
            ],
            shippingDetails: {
              name: 'John Doe',
              email: 'john@example.com',
              address: '123 Main St',
              city: 'New York',
              state: 'NY',
              zipCode: '10001',
            },
          }),
        });

        expect(response.status).toBe(404);
        const json = await response.json();
        expect(json).toHaveProperty('error');
        expect(json.errorCode).toBe('ProductNotFoundError');
      },
    });
  });

  test('handles InsufficientStockError', async () => {
    vi.mocked(checkoutService.createCardPayment).mockRejectedValue(
      new InsufficientStockError(),
    );

    await testApiHandler({
      appHandler: { POST },
      test: async ({ fetch }) => {
        const response = await fetch({
          method: 'POST',
          body: JSON.stringify({
            amountCents: 10_000,
            items: [
              {
                id: 'prod-1',
                name: 'Product 1',
                priceCents: 5_000,
                quantity: 2,
              },
            ],
            shippingDetails: {
              name: 'John Doe',
              email: 'john@example.com',
              address: '123 Main St',
              city: 'New York',
              state: 'NY',
              zipCode: '10001',
            },
          }),
        });

        expect(response.status).toBe(409);
        const json = await response.json();
        expect(json).toHaveProperty('error');
        expect(json.errorCode).toBe('InsufficientStockError');
      },
    });
  });

  test('handles PaymentIntentCreationFailedError', async () => {
    vi.mocked(checkoutService.createCardPayment).mockRejectedValue(
      new PaymentIntentCreationFailedError(),
    );

    await testApiHandler({
      appHandler: { POST },
      test: async ({ fetch }) => {
        const response = await fetch({
          method: 'POST',
          body: JSON.stringify({
            amountCents: 10_000,
            items: [
              {
                id: 'prod-1',
                name: 'Product 1',
                priceCents: 5_000,
                quantity: 2,
              },
            ],
            shippingDetails: {
              name: 'John Doe',
              email: 'john@example.com',
              address: '123 Main St',
              city: 'New York',
              state: 'NY',
              zipCode: '10001',
            },
          }),
        });

        expect(response.status).toBe(502);
        const json = await response.json();
        expect(json).toHaveProperty('error');
        expect(json.errorCode).toBe('PaymentIntentCreationFailedError');
      },
    });
  });

  test('handles generic service errors', async () => {
    vi.mocked(checkoutService.createCardPayment).mockRejectedValue(
      new Error('Unexpected error'),
    );

    await testApiHandler({
      appHandler: { POST },
      test: async ({ fetch }) => {
        const response = await fetch({
          method: 'POST',
          body: JSON.stringify({
            amountCents: 10_000,
            items: [
              {
                id: 'prod-1',
                name: 'Product 1',
                priceCents: 5_000,
                quantity: 2,
              },
            ],
            shippingDetails: {
              name: 'John Doe',
              email: 'john@example.com',
              address: '123 Main St',
              city: 'New York',
              state: 'NY',
              zipCode: '10001',
            },
          }),
        });

        expect(response.status).toBe(500);
        const json = await response.json();
        expect(json).toHaveProperty('error');
      },
    });
  });
});
