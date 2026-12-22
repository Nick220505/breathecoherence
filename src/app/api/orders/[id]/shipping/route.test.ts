import { testApiHandler } from 'next-test-api-route-handler';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import {
  OrderAlreadyProcessedError,
  OrderNotFoundError,
} from '@/features/orders/errors';
import { orderService } from '@/features/orders/service';
import type { OrderDelivery } from '@/features/orders/types';

import { GET, PUT } from './route';

vi.mock('server-only', () => ({}));
vi.mock('@/features/orders/service', () => ({
  orderService: { getDelivery: vi.fn(), updateCardDelivery: vi.fn() },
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

const delivery: OrderDelivery = {
  id: 'order-1',
  paymentMethod: 'CARD',
  customerName: 'Customer',
  customerEmail: 'customer@example.com',
  shippingAddress: '1 Main Street',
  shippingCity: 'Miami',
  shippingState: 'FL',
  shippingZipCode: '33101',
  notes: 'Ring twice',
};

const consoleErrorSpy = vi.spyOn(console, 'error');

const signInAs = (role: string) =>
  mockGetSession.mockResolvedValue({ user: { id: 'user-1', role } });

const requestDelivery = (check: (response: Response) => Promise<void>) =>
  testApiHandler({
    appHandler: { GET },
    params: { id: 'order-1' },
    test: async ({ fetch }) => {
      const response = await fetch();
      await check(response);
    },
  });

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
    signInAs('USER');
    vi.mocked(orderService.getDelivery).mockResolvedValue(delivery);
    vi.mocked(orderService.updateCardDelivery).mockResolvedValue(undefined);
  });

  afterEach(() => {
    consoleErrorSpy.mockReset();
  });

  describe('GET', () => {
    test.each(['ADMIN', 'EMPLOYEE'])(
      'returns the delivery details to %s',
      async (role) => {
        signInAs(role);

        await requestDelivery(async (response) => {
          expect(response.status).toBe(200);
          expect(await response.json()).toEqual(delivery);
        });
      },
    );

    test.each(['USER', 'THERAPIST'])(
      'does not show the delivery details to %s',
      async (role) => {
        signInAs(role);

        await requestDelivery(async (response) => {
          expect(response.status).toBe(403);
          expect(orderService.getDelivery).not.toHaveBeenCalled();
        });
      },
    );

    test('returns 401 without a session', async () => {
      mockGetSession.mockResolvedValue(null);

      await requestDelivery(async (response) => {
        expect(response.status).toBe(401);
        expect(orderService.getDelivery).not.toHaveBeenCalled();
      });
    });

    test('returns 404 when the order does not exist', async () => {
      signInAs('ADMIN');
      vi.mocked(orderService.getDelivery).mockRejectedValue(
        new OrderNotFoundError(),
      );

      await requestDelivery(async (response) => {
        expect(response.status).toBe(404);
      });
    });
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
