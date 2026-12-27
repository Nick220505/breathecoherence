import { testApiHandler } from 'next-test-api-route-handler';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { CheckoutTotalChangedError } from '@/features/checkout/errors';
import { checkoutService } from '@/features/checkout/service';
import {
  ReservationTooLargeError,
  TooManyReservationsError,
} from '@/features/orders/errors';
import {
  InsufficientStockError,
  ProductBaseRequiredError,
} from '@/features/products/errors';
import { TooManyRequestsError } from '@/features/request-limits/errors';

import { POST } from './route';

vi.mock('server-only', () => ({}));
vi.mock('@/features/checkout/service', () => ({
  checkoutService: { createPhysicalOrder: vi.fn() },
}));

const mockGetSession = vi.hoisted(() => vi.fn());

vi.mock('@/features/auth/service', () => ({
  authService: { getSession: mockGetSession },
}));

const requestBody = {
  totalCents: 2119,
  items: [
    {
      id: 'custom-blend-uuid',
      quantity: 1,
      customBlend: { base: 'water', essenceIds: ['essence-1', 'essence-2'] },
    },
  ],
  shippingDetails: {
    name: 'Customer',
    email: 'customer@example.com',
    address: '1 Main Street',
    city: 'Miami',
    state: 'FL',
    postalCode: '33101',
  },
};

describe('Physical payment API Route', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetSession.mockResolvedValue({
      user: {
        id: 'user-1',
        name: 'Customer',
        email: 'customer@example.com',
        role: 'USER',
      },
    });
    vi.mocked(checkoutService.createPhysicalOrder).mockResolvedValue({
      orderId: 'order-1',
      status: 'PENDING',
      amountCents: 2119,
    });
  });

  test('creates a physical order for the session user', async () => {
    await testApiHandler({
      appHandler: { POST },
      url: '/api/orders/physical-payment?locale=es',
      test: async ({ fetch }) => {
        const response = await fetch({
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(requestBody),
        });

        expect(response.status).toBe(201);
        expect(await response.json()).toEqual({
          orderId: 'order-1',
          status: 'PENDING',
          amountCents: 2119,
        });
        expect(checkoutService.createPhysicalOrder).toHaveBeenCalledWith(
          'user-1',
          requestBody,
          'es',
        );
      },
    });
  });

  test('returns 401 without a session', async () => {
    mockGetSession.mockResolvedValue(null);

    await testApiHandler({
      appHandler: { POST },
      test: async ({ fetch }) => {
        const response = await fetch({
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(requestBody),
        });

        expect(response.status).toBe(401);
        expect(checkoutService.createPhysicalOrder).not.toHaveBeenCalled();
      },
    });
  });

  test('returns 409 when stock runs out', async () => {
    vi.mocked(checkoutService.createPhysicalOrder).mockRejectedValue(
      new InsufficientStockError(),
    );

    await testApiHandler({
      appHandler: { POST },
      test: async ({ fetch }) => {
        const response = await fetch({
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(requestBody),
        });

        expect(response.status).toBe(409);
        expect((await response.json()).errorCode).toBe(
          'InsufficientStockError',
        );
      },
    });
  });

  test.each([
    [new CheckoutTotalChangedError(), 409],
    [new TooManyReservationsError(), 409],
    [new ReservationTooLargeError(), 409],
    [new ProductBaseRequiredError(), 400],
    [new TooManyRequestsError(), 429],
  ])('explains %s with status %i', async (error, status) => {
    vi.mocked(checkoutService.createPhysicalOrder).mockRejectedValue(error);

    await testApiHandler({
      appHandler: { POST },
      test: async ({ fetch }) => {
        const response = await fetch({
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(requestBody),
        });

        expect(response.status).toBe(status);
        expect((await response.json()).errorCode).toBe(error.name);
      },
    });
  });
});
