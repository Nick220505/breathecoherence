import { testApiHandler } from 'next-test-api-route-handler';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { CheckoutTotalChangedError } from '@/features/checkout/errors';
import {
  OrderAlreadyProcessedError,
  OrderNotFoundError,
} from '@/features/orders/errors';
import { orderService } from '@/features/orders/service';
import { TooManyRequestsError } from '@/features/request-limits/errors';
import {
  TaxAddressNotFoundError,
  TaxCalculationFailedError,
} from '@/features/taxes/errors';

import { PUT } from './route';

vi.mock('server-only', () => ({}));
vi.mock('@/features/orders/service', () => ({
  orderService: { updateCardDelivery: vi.fn() },
}));

const mockGetSession = vi.hoisted(() => vi.fn());

vi.mock('@/features/auth/service', () => ({
  authService: { getSession: mockGetSession },
}));

const checkout = {
  name: 'Customer',
  email: 'customer@example.com',
  address: '1 Main Street',
  city: 'Miami',
  state: 'FL',
  postalCode: '33101',
  orderNotes: 'Ring twice',
};

const consoleErrorSpy = vi.spyOn(console, 'error');

const saveDelivery = (
  body: object,
  check: (response: Response) => Promise<void>,
) =>
  testApiHandler({
    appHandler: { PUT },
    params: { id: 'order-1' },
    test: async ({ fetch }) => {
      const response = await fetch({
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      await check(response);
    },
  });

describe('Order shipping API Route', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    consoleErrorSpy.mockImplementation(() => undefined);
    mockGetSession.mockResolvedValue({ user: { id: 'user-1', role: 'USER' } });
    vi.mocked(orderService.updateCardDelivery).mockResolvedValue(undefined);
  });

  afterEach(() => {
    consoleErrorSpy.mockReset();
  });

  describe('PUT', () => {
    test('saves the delivery details for the session user', async () => {
      await saveDelivery(checkout, async (response) => {
        expect(response.status).toBe(204);
        expect(orderService.updateCardDelivery).toHaveBeenCalledWith(
          'order-1',
          'user-1',
          checkout,
        );
      });
    });

    test('returns 401 without a session', async () => {
      mockGetSession.mockResolvedValue(null);

      await saveDelivery(checkout, async (response) => {
        expect(response.status).toBe(401);
        expect(orderService.updateCardDelivery).not.toHaveBeenCalled();
      });
    });

    test('returns 400 for incomplete details', async () => {
      await saveDelivery({ ...checkout, address: '' }, async (response) => {
        expect(response.status).toBe(400);
        expect(orderService.updateCardDelivery).not.toHaveBeenCalled();
      });
    });

    test('returns 404 for the order of another customer', async () => {
      vi.mocked(orderService.updateCardDelivery).mockRejectedValue(
        new OrderNotFoundError(),
      );

      await saveDelivery(checkout, async (response) => {
        expect(response.status).toBe(404);
      });
    });

    test('returns 409 when the order was already processed', async () => {
      vi.mocked(orderService.updateCardDelivery).mockRejectedValue(
        new OrderAlreadyProcessedError(),
      );

      await saveDelivery(checkout, async (response) => {
        expect(response.status).toBe(409);
        expect(await response.json()).toEqual({
          error: 'This order has already been processed',
          errorCode: 'OrderAlreadyProcessedError',
        });
      });
    });

    test('returns 409 when the new state changes the total', async () => {
      vi.mocked(orderService.updateCardDelivery).mockRejectedValue(
        new CheckoutTotalChangedError(),
      );

      await saveDelivery(checkout, async (response) => {
        expect(response.status).toBe(409);
        expect(await response.json()).toEqual({
          error: 'The total of the order changed',
          errorCode: 'CheckoutTotalChangedError',
        });
      });
    });

    test.each([
      { error: new TaxAddressNotFoundError(), status: 400 },
      { error: new TaxCalculationFailedError(), status: 502 },
      { error: new TooManyRequestsError(), status: 429 },
    ])('returns $status to $error.name', async ({ error, status }) => {
      vi.mocked(orderService.updateCardDelivery).mockRejectedValue(error);

      await saveDelivery(checkout, async (response) => {
        expect(response.status).toBe(status);
        expect(await response.json()).toEqual({
          error: error.message,
          errorCode: error.name,
        });
      });
    });

    test('returns 500 when the details cannot be saved', async () => {
      vi.mocked(orderService.updateCardDelivery).mockRejectedValue(
        new Error('Connection terminated'),
      );

      await saveDelivery(checkout, async (response) => {
        expect(response.status).toBe(500);
        expect(await response.json()).toEqual({
          error: 'Failed to update delivery details',
        });
      });
    });
  });
});
