import { testApiHandler } from 'next-test-api-route-handler';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { OrderNotFoundError } from '@/features/orders/errors';
import {
  PaymentAccessDeniedError,
  PaymentOrderNotFoundError,
} from '@/features/payments/errors';
import { paymentService } from '@/features/payments/service';
import { InsufficientStockError } from '@/features/products/errors';

import { GET } from './route';

vi.mock('server-only', () => ({}));
vi.mock('@/features/payments/service', () => ({
  paymentService: { getPaymentDetails: vi.fn() },
}));

const mockGetSession = vi.hoisted(() => vi.fn());

vi.mock('@/features/auth/service', () => ({
  authService: { getSession: mockGetSession },
}));

const sessionUser = {
  id: 'user-1',
  name: 'John',
  email: 'john@example.com',
  role: 'USER',
};

describe('Payments [id] API Route', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetSession.mockResolvedValue({ user: sessionUser });
    vi.mocked(paymentService.getPaymentDetails).mockResolvedValue({
      paymentIntentId: 'pi_123',
      orderId: 'order-1',
      status: 'succeeded',
      amountCents: 2125,
    });
  });

  test('returns payment details for the session user', async () => {
    await testApiHandler({
      appHandler: { GET },
      params: { id: 'pi_123' },
      test: async ({ fetch }) => {
        const response = await fetch();
        expect(response.status).toBe(200);
        expect(await response.json()).toEqual({
          paymentIntentId: 'pi_123',
          orderId: 'order-1',
          status: 'succeeded',
          amountCents: 2125,
        });
        expect(paymentService.getPaymentDetails).toHaveBeenCalledWith(
          'pi_123',
          sessionUser,
        );
      },
    });
  });

  test('returns 401 for an anonymous visitor without calling the service', async () => {
    mockGetSession.mockResolvedValue(null);

    await testApiHandler({
      appHandler: { GET },
      params: { id: 'pi_123' },
      test: async ({ fetch }) => {
        const response = await fetch();
        expect(response.status).toBe(401);
        expect(paymentService.getPaymentDetails).not.toHaveBeenCalled();
      },
    });
  });

  test.each([
    [new PaymentAccessDeniedError(), 403],
    [new PaymentOrderNotFoundError(), 404],
    [new OrderNotFoundError(), 404],
    [new InsufficientStockError(), 409],
  ])('maps %s to status %i', async (error, status) => {
    vi.mocked(paymentService.getPaymentDetails).mockRejectedValue(error);

    await testApiHandler({
      appHandler: { GET },
      params: { id: 'pi_123' },
      test: async ({ fetch }) => {
        const response = await fetch();
        expect(response.status).toBe(status);
        expect(await response.json()).toEqual({
          error: error.message,
          errorCode: error.name,
        });
      },
    });
  });

  test('returns 500 on an unexpected error', async () => {
    vi.mocked(paymentService.getPaymentDetails).mockRejectedValue(
      new Error('Stripe exploded'),
    );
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
});
