import { beforeEach, describe, expect, test, vi } from 'vitest';
import { testApiHandler } from 'next-test-api-route-handler';

import { GET } from './route';
import { orderService } from '@/features/orders/service';
import { OrderNotFoundError } from '@/features/orders/errors';
import { InsufficientStockError } from '@/features/products/errors';
import type { OrderWithItemsAndProducts } from '@/features/orders/types';

vi.mock('server-only', () => ({}));
vi.mock('@/features/orders/service');

const mockRetrieve = vi.hoisted(() => vi.fn());
const mockAuth = vi.hoisted(() => vi.fn());

vi.mock('stripe', () => ({
  default: class StripeMock {
    paymentIntents = { retrieve: mockRetrieve };
  },
}));

vi.mock('@/auth', () => ({ auth: mockAuth }));

const buildOrder = (
  overrides: Partial<OrderWithItemsAndProducts> = {},
): OrderWithItemsAndProducts => ({
  id: 'order-1',
  userId: 'user-1',
  status: 'PAID',
  total: 21.25,
  createdAt: new Date('2026-01-01T00:00:00Z'),
  updatedAt: new Date('2026-01-01T00:00:00Z'),
  items: [],
  ...overrides,
});

const buildPaymentIntent = (overrides = {}) => ({
  id: 'pi_123',
  status: 'succeeded',
  amount: 2125,
  metadata: { orderId: 'order-1', userId: 'user-1' },
  ...overrides,
});

describe('Payments [id] API Route', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRetrieve.mockResolvedValue(buildPaymentIntent());
    mockAuth.mockResolvedValue({
      user: {
        id: 'user-1',
        name: 'John',
        email: 'john@example.com',
        role: 'USER',
      },
    });
    vi.mocked(orderService.processPayment).mockResolvedValue(buildOrder());
    vi.mocked(orderService.getDetail).mockResolvedValue(buildOrder());
  });

  test('returns payment details and processes a succeeded payment', async () => {
    await testApiHandler({
      appHandler: { GET },
      params: { id: 'pi_123' },
      test: async ({ fetch }) => {
        const response = await fetch();
        expect(response.status).toBe(200);
        const data = await response.json();
        expect(data).toEqual({
          paymentIntentId: 'pi_123',
          orderId: 'order-1',
          status: 'succeeded',
          amount: 21.25,
        });
        expect(orderService.processPayment).toHaveBeenCalledWith('order-1');
      },
    });
  });

  test('does not process the payment when the intent has not succeeded', async () => {
    mockRetrieve.mockResolvedValue(
      buildPaymentIntent({ status: 'processing' }),
    );

    await testApiHandler({
      appHandler: { GET },
      params: { id: 'pi_123' },
      test: async ({ fetch }) => {
        const response = await fetch();
        expect(response.status).toBe(200);
        expect(orderService.processPayment).not.toHaveBeenCalled();
      },
    });
  });

  test('returns 403 when a non-admin requests another user payment', async () => {
    mockRetrieve.mockResolvedValue(
      buildPaymentIntent({ metadata: { orderId: 'order-1', userId: 'other' } }),
    );

    await testApiHandler({
      appHandler: { GET },
      params: { id: 'pi_123' },
      test: async ({ fetch }) => {
        const response = await fetch();
        expect(response.status).toBe(403);
        const data = await response.json();
        expect(data.error).toBe('Unauthorized to access this payment');
        expect(orderService.processPayment).not.toHaveBeenCalled();
      },
    });
  });

  test('allows an admin to access another user payment', async () => {
    mockAuth.mockResolvedValue({
      user: {
        id: 'admin-1',
        name: 'Admin',
        email: 'a@example.com',
        role: 'ADMIN',
      },
    });
    mockRetrieve.mockResolvedValue(
      buildPaymentIntent({ metadata: { orderId: 'order-1', userId: 'other' } }),
    );

    await testApiHandler({
      appHandler: { GET },
      params: { id: 'pi_123' },
      test: async ({ fetch }) => {
        const response = await fetch();
        expect(response.status).toBe(200);
      },
    });
  });

  test('returns 404 when the payment has no order reference', async () => {
    mockRetrieve.mockResolvedValue(
      buildPaymentIntent({ metadata: { userId: 'user-1' } }),
    );

    await testApiHandler({
      appHandler: { GET },
      params: { id: 'pi_123' },
      test: async ({ fetch }) => {
        const response = await fetch();
        expect(response.status).toBe(404);
        const data = await response.json();
        expect(data.error).toBe('Order not found for this payment');
      },
    });
  });

  test('returns 409 when stock ran out while capturing the payment', async () => {
    vi.mocked(orderService.processPayment).mockRejectedValue(
      new InsufficientStockError(),
    );

    await testApiHandler({
      appHandler: { GET },
      params: { id: 'pi_123' },
      test: async ({ fetch }) => {
        const response = await fetch();
        expect(response.status).toBe(409);
        const data = await response.json();
        expect(data.errorCode).toBe('InsufficientStockError');
      },
    });
  });

  test('returns 404 when the order no longer exists', async () => {
    vi.mocked(orderService.processPayment).mockRejectedValue(
      new OrderNotFoundError(),
    );

    await testApiHandler({
      appHandler: { GET },
      params: { id: 'pi_123' },
      test: async ({ fetch }) => {
        const response = await fetch();
        expect(response.status).toBe(404);
        const data = await response.json();
        expect(data.errorCode).toBe('OrderNotFoundError');
      },
    });
  });

  test('returns 500 on an unexpected error', async () => {
    mockRetrieve.mockRejectedValue(new Error('Stripe exploded'));
    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});

    await testApiHandler({
      appHandler: { GET },
      params: { id: 'pi_123' },
      test: async ({ fetch }) => {
        const response = await fetch();
        expect(response.status).toBe(500);
        expect(await response.json()).toEqual({
          error: 'Error fetching payment details',
        });
      },
    });

    consoleErrorSpy.mockRestore();
  });

  test('returns 401 for an anonymous visitor without touching Stripe', async () => {
    mockAuth.mockResolvedValue(null);

    await testApiHandler({
      appHandler: { GET },
      params: { id: 'pi_123' },
      test: async ({ fetch }) => {
        const response = await fetch();
        expect(response.status).toBe(401);
        expect(mockRetrieve).not.toHaveBeenCalled();
        expect(orderService.processPayment).not.toHaveBeenCalled();
      },
    });
  });

  test('returns 403 when a non-admin requests a payment without an owner', async () => {
    mockRetrieve.mockResolvedValue(
      buildPaymentIntent({ metadata: { orderId: 'order-1' } }),
    );

    await testApiHandler({
      appHandler: { GET },
      params: { id: 'pi_123' },
      test: async ({ fetch }) => {
        const response = await fetch();
        expect(response.status).toBe(403);
        expect(orderService.processPayment).not.toHaveBeenCalled();
      },
    });
  });
});
