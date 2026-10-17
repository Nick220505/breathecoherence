import { beforeEach, describe, expect, test, vi } from 'vitest';
import { testApiHandler } from 'next-test-api-route-handler';

import { GET, PATCH } from './route';
import { orderService } from '@/features/orders/service';
import {
  InvalidOrderTransitionError,
  OrderNotFoundError,
} from '@/features/orders/errors';
import type { OrderWithItemsAndProducts } from '@/features/orders/types';

vi.mock('server-only', () => ({}));
vi.mock('@/features/orders/service');

const mockGetSession = vi.hoisted(() => vi.fn());

vi.mock('@/features/auth/service', () => ({
  authService: { getSession: mockGetSession },
}));

const buildOrder = (
  overrides: Partial<OrderWithItemsAndProducts> = {},
): OrderWithItemsAndProducts => ({
  id: 'order-1',
  userId: 'user-1',
  status: 'PENDING',
  total: 21.25,
  createdAt: new Date('2026-01-01T00:00:00Z'),
  updatedAt: new Date('2026-01-01T00:00:00Z'),
  items: [
    {
      id: 'item-1',
      orderId: 'order-1',
      productId: 'product-1',
      productName: 'Tourmaline Pendant',
      productDescription: 'A pendant',
      productImageBase64: null,
      customBlendEssenceIds: null,
      quantity: 1,
      price: 21.25,
      createdAt: new Date('2026-01-01T00:00:00Z'),
      updatedAt: new Date('2026-01-01T00:00:00Z'),
      product: {
        id: 'product-1',
        name: 'Tourmaline Pendant',
        description: 'A pendant',
        price: 21.25,
        imageBase64: null,
        categoryId: 'category-1',
      },
    },
  ],
  ...overrides,
});

const asAdmin = () =>
  mockGetSession.mockResolvedValue({
    user: {
      id: 'admin-1',
      name: 'Admin',
      email: 'a@example.com',
      role: 'ADMIN',
    },
  });

const asUser = () =>
  mockGetSession.mockResolvedValue({
    user: {
      id: 'user-1',
      name: 'John',
      email: 'john@example.com',
      role: 'USER',
    },
  });

const asEmployee = () =>
  mockGetSession.mockResolvedValue({
    user: {
      id: 'employee-1',
      name: 'Employee',
      email: 'employee@example.com',
      role: 'EMPLOYEE',
    },
  });

describe('Orders [id] API Route', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    asAdmin();
  });

  describe('GET', () => {
    test('returns the order for an admin', async () => {
      vi.mocked(orderService.getById).mockResolvedValue(buildOrder());

      await testApiHandler({
        appHandler: { GET },
        params: { id: 'order-1' },
        test: async ({ fetch }) => {
          const response = await fetch();
          expect(response.status).toBe(200);
          const data = await response.json();
          expect(data.id).toBe('order-1');
          expect(orderService.getById).toHaveBeenCalledWith(
            'order-1',
            undefined,
          );
        },
      });
    });

    test('returns the order for an employee', async () => {
      asEmployee();
      vi.mocked(orderService.getById).mockResolvedValue(buildOrder());

      await testApiHandler({
        appHandler: { GET },
        params: { id: 'order-1' },
        test: async ({ fetch }) => {
          const response = await fetch();
          expect(response.status).toBe(200);
          const data = await response.json();
          expect(data.id).toBe('order-1');
          expect(orderService.getById).toHaveBeenCalledWith(
            'order-1',
            undefined,
          );
        },
      });
    });

    test('scopes the lookup to the authenticated user for non-admins', async () => {
      asUser();
      vi.mocked(orderService.getById).mockResolvedValue(buildOrder());

      await testApiHandler({
        appHandler: { GET },
        params: { id: 'order-1' },
        test: async ({ fetch }) => {
          const response = await fetch();
          expect(response.status).toBe(200);
          expect(orderService.getById).toHaveBeenCalledWith(
            'order-1',
            'user-1',
          );
        },
      });
    });

    test('returns 404 when the order is not accessible', async () => {
      asUser();
      vi.mocked(orderService.getById).mockRejectedValue(
        new OrderNotFoundError(),
      );

      await testApiHandler({
        appHandler: { GET },
        params: { id: 'someone-elses-order' },
        test: async ({ fetch }) => {
          const response = await fetch();
          expect(response.status).toBe(404);
          const data = await response.json();
          expect(data.error).toBe('Order not found');
          expect(data.errorCode).toBe('OrderNotFoundError');
        },
      });
    });

    test('returns 500 on an unexpected error', async () => {
      vi.mocked(orderService.getById).mockRejectedValue(
        new Error('Database exploded'),
      );
      const consoleErrorSpy = vi
        .spyOn(console, 'error')
        .mockImplementation(() => {});

      await testApiHandler({
        appHandler: { GET },
        params: { id: 'order-1' },
        test: async ({ fetch }) => {
          const response = await fetch();
          expect(response.status).toBe(500);
          expect(await response.json()).toEqual({
            error: 'Failed to fetch order',
          });
        },
      });

      consoleErrorSpy.mockRestore();
    });

    test('returns 401 without a session', async () => {
      mockGetSession.mockResolvedValue(null);

      await testApiHandler({
        appHandler: { GET },
        params: { id: 'order-1' },
        test: async ({ fetch }) => {
          const response = await fetch();
          expect(response.status).toBe(401);
          expect(orderService.getById).not.toHaveBeenCalled();
        },
      });
    });
  });

  describe('PATCH', () => {
    test('updates the order status as an admin', async () => {
      vi.mocked(orderService.updateStatus).mockResolvedValue(
        buildOrder({ status: 'SHIPPED' }),
      );

      await testApiHandler({
        appHandler: { PATCH },
        params: { id: 'order-1' },
        test: async ({ fetch }) => {
          const response = await fetch({
            method: 'PATCH',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ status: 'SHIPPED' }),
          });
          expect(response.status).toBe(200);
          const data = await response.json();
          expect(data.status).toBe('SHIPPED');
          expect(orderService.updateStatus).toHaveBeenCalledWith('order-1', {
            status: 'SHIPPED',
          });
        },
      });
    });

    test('returns 409 when the status transition is not allowed', async () => {
      vi.mocked(orderService.updateStatus).mockRejectedValue(
        new InvalidOrderTransitionError(),
      );

      await testApiHandler({
        appHandler: { PATCH },
        params: { id: 'order-1' },
        test: async ({ fetch }) => {
          const response = await fetch({
            method: 'PATCH',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ status: 'SHIPPED' }),
          });

          expect(response.status).toBe(409);
          const data = await response.json();
          expect(data.error).toBe(
            'The order status cannot be changed to the requested status',
          );
          expect(data.errorCode).toBe('InvalidOrderTransitionError');
        },
      });
    });

    test('returns 403 for a non-admin', async () => {
      asUser();

      await testApiHandler({
        appHandler: { PATCH },
        params: { id: 'order-1' },
        test: async ({ fetch }) => {
          const response = await fetch({
            method: 'PATCH',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ status: 'SHIPPED' }),
          });
          expect(response.status).toBe(403);
          expect(orderService.updateStatus).not.toHaveBeenCalled();
        },
      });
    });

    test('returns 400 for an invalid status', async () => {
      await testApiHandler({
        appHandler: { PATCH },
        params: { id: 'order-1' },
        test: async ({ fetch }) => {
          const response = await fetch({
            method: 'PATCH',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ status: 'NOT_A_STATUS' }),
          });
          expect(response.status).toBe(400);
          const data = await response.json();
          expect(data.error).toBe('Validation failed');
          expect(data.details).toBeDefined();
          expect(orderService.updateStatus).not.toHaveBeenCalled();
        },
      });
    });

    test('requires return approval instead of directly setting RETURNED', async () => {
      await testApiHandler({
        appHandler: { PATCH },
        params: { id: 'order-1' },
        test: async ({ fetch }) => {
          const response = await fetch({
            method: 'PATCH',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ status: 'RETURNED' }),
          });

          expect(response.status).toBe(400);
          expect(orderService.updateStatus).not.toHaveBeenCalled();
        },
      });
    });

    test('returns 401 without a session', async () => {
      mockGetSession.mockResolvedValue(null);

      await testApiHandler({
        appHandler: { PATCH },
        params: { id: 'order-1' },
        test: async ({ fetch }) => {
          const response = await fetch({
            method: 'PATCH',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ status: 'SHIPPED' }),
          });
          expect(response.status).toBe(401);
        },
      });
    });

    test('returns 500 on an unexpected error', async () => {
      vi.mocked(orderService.updateStatus).mockRejectedValue(
        new Error('Database exploded'),
      );
      const consoleErrorSpy = vi
        .spyOn(console, 'error')
        .mockImplementation(() => {});

      await testApiHandler({
        appHandler: { PATCH },
        params: { id: 'order-1' },
        test: async ({ fetch }) => {
          const response = await fetch({
            method: 'PATCH',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ status: 'SHIPPED' }),
          });
          expect(response.status).toBe(500);
          expect(await response.json()).toEqual({
            error: 'Failed to update order',
          });
        },
      });

      consoleErrorSpy.mockRestore();
    });
  });
});
