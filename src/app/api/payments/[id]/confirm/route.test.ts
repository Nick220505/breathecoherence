import { testApiHandler } from 'next-test-api-route-handler';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { OrderNotFoundError } from '@/features/orders/errors';
import {
  PaymentAccessDeniedError,
  PaymentAmountMismatchError,
  PaymentOrderNotFoundError,
} from '@/features/payments/errors';
import { paymentService } from '@/features/payments/service';
import type { PaymentDetails } from '@/features/payments/types';
import { InsufficientStockError } from '@/features/products/errors';

import { POST } from './route';

vi.mock('server-only', () => ({}));
vi.mock('@/features/payments/service', () => ({
  paymentService: { confirmCardPayment: vi.fn() },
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

const paymentDetails: PaymentDetails = {
  paymentIntentId: 'pi_123',
  status: 'succeeded',
  receipt: {
    orderId: 'order-1',
    status: 'PAID',
    subtotalCents: 2125,
    taxCents: 128,
    totalCents: 2253,
    isConfirmationEmailSent: true,
  },
};

describe('Payments [id] confirm API Route', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetSession.mockResolvedValue({ user: sessionUser });
    vi.mocked(paymentService.confirmCardPayment).mockResolvedValue(
      paymentDetails,
    );
  });

  test('confirms the payment of the session user', async () => {
    await testApiHandler({
      appHandler: { POST },
      params: { id: 'pi_123' },
      test: async ({ fetch }) => {
        const response = await fetch({ method: 'POST' });
        expect(response.status).toBe(200);
        expect(await response.json()).toEqual(paymentDetails);
        expect(paymentService.confirmCardPayment).toHaveBeenCalledWith(
          'pi_123',
          sessionUser,
        );
      },
    });
  });

  test('returns 401 for an anonymous visitor without calling the service', async () => {
    mockGetSession.mockResolvedValue(null);

    await testApiHandler({
      appHandler: { POST },
      params: { id: 'pi_123' },
      test: async ({ fetch }) => {
        const response = await fetch({ method: 'POST' });
        expect(response.status).toBe(401);
        expect(paymentService.confirmCardPayment).not.toHaveBeenCalled();
      },
    });
  });

  test.each([
    [new PaymentAccessDeniedError(), 403],
    [new PaymentOrderNotFoundError(), 404],
    [new OrderNotFoundError(), 404],
    [new InsufficientStockError(), 409],
    [new PaymentAmountMismatchError(), 409],
  ])('maps %s to status %i', async (error, status) => {
    vi.mocked(paymentService.confirmCardPayment).mockRejectedValue(error);

    await testApiHandler({
      appHandler: { POST },
      params: { id: 'pi_123' },
      test: async ({ fetch }) => {
        const response = await fetch({ method: 'POST' });
        expect(response.status).toBe(status);
        expect(await response.json()).toEqual({
          error: error.message,
          errorCode: error.name,
        });
      },
    });
  });

  test('returns 500 on an unexpected error', async () => {
    vi.mocked(paymentService.confirmCardPayment).mockRejectedValue(
      new Error('Stripe exploded'),
    );
    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});

    await testApiHandler({
      appHandler: { POST },
      params: { id: 'pi_123' },
      test: async ({ fetch }) => {
        const response = await fetch({ method: 'POST' });
        expect(response.status).toBe(500);
        expect(await response.json()).toEqual({
          error: 'Error confirming card payment',
        });
      },
    });

    consoleErrorSpy.mockRestore();
  });
});
