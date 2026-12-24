import { testApiHandler } from 'next-test-api-route-handler';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import {
  ReturnQuantityExceededError,
  ReturnRequestAlreadyExistsError,
  ReturnRequestNotAllowedError,
} from '@/features/orders/errors';
import { orderService } from '@/features/orders/service';

import { POST } from './route';

vi.mock('@/features/orders/service', () => ({
  orderService: { createReturnRequest: vi.fn() },
}));

const mockGetSession = vi.hoisted(() => vi.fn());

vi.mock('@/features/auth/service', () => ({
  authService: { getSession: mockGetSession },
}));

const requestBody = {
  type: 'EXCHANGE',
  reason: 'The item arrived damaged',
  items: [{ orderItemId: 'item-1', quantity: 1 }],
};

describe('Order return request API Route', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetSession.mockResolvedValue({
      user: { id: 'user-1', role: 'USER' },
    });
    vi.mocked(orderService.createReturnRequest).mockResolvedValue({
      id: 'return-1',
      orderId: 'order-1',
      requesterId: 'user-1',
      type: 'EXCHANGE',
      reason: 'The item arrived damaged',
      status: 'REQUESTED',
      reviewedById: null,
      reviewedAt: null,
      createdAt: new Date('2026-01-02T00:00:00Z'),
      updatedAt: new Date('2026-01-02T00:00:00Z'),
    });
  });

  test('creates the return request for the authenticated customer', async () => {
    await testApiHandler({
      appHandler: { POST },
      params: { id: 'order-1' },
      test: async ({ fetch }) => {
        const response = await fetch({
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(requestBody),
        });

        expect(response.status).toBe(201);
        expect(orderService.createReturnRequest).toHaveBeenCalledWith({
          orderId: 'order-1',
          requesterId: 'user-1',
          ...requestBody,
        });
      },
    });
  });

  test('requires an authenticated customer', async () => {
    mockGetSession.mockResolvedValue(null);

    await testApiHandler({
      appHandler: { POST },
      params: { id: 'order-1' },
      test: async ({ fetch }) => {
        const response = await fetch({ method: 'POST' });
        expect(response.status).toBe(401);
        expect(orderService.createReturnRequest).not.toHaveBeenCalled();
      },
    });
  });

  test('rejects a request without products', async () => {
    await testApiHandler({
      appHandler: { POST },
      params: { id: 'order-1' },
      test: async ({ fetch }) => {
        const response = await fetch({
          method: 'POST',
          body: JSON.stringify({ ...requestBody, items: [] }),
        });

        expect(response.status).toBe(400);
        expect(orderService.createReturnRequest).not.toHaveBeenCalled();
      },
    });
  });

  test.each([
    new ReturnQuantityExceededError(),
    new ReturnRequestAlreadyExistsError(),
    new ReturnRequestNotAllowedError(),
  ])('answers 409 to %s', async (error) => {
    vi.mocked(orderService.createReturnRequest).mockRejectedValue(error);

    await testApiHandler({
      appHandler: { POST },
      params: { id: 'order-1' },
      test: async ({ fetch }) => {
        const response = await fetch({
          method: 'POST',
          body: JSON.stringify(requestBody),
        });

        expect(response.status).toBe(409);
        expect((await response.json()).errorCode).toBe(error.name);
      },
    });
  });
});
