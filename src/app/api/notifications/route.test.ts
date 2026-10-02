import { beforeEach, describe, expect, test, vi } from 'vitest';
import { testApiHandler } from 'next-test-api-route-handler';

import { GET } from './route';
import { orderService } from '@/features/orders/service';

vi.mock('@/features/orders/service', () => ({
  orderService: { getNotifications: vi.fn() },
}));

const mockAuth = vi.hoisted(() => vi.fn());

vi.mock('@/auth', () => ({ auth: mockAuth }));

describe('Notifications API Route', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuth.mockResolvedValue({
      user: { id: 'employee-1', role: 'EMPLOYEE' },
    });
    vi.mocked(orderService.getNotifications).mockResolvedValue([
      {
        id: 'return-1',
        type: 'RETURN_REQUEST',
        orderId: 'order-1',
        status: 'REQUESTED',
        reason: 'The item arrived damaged',
        createdAt: '2026-01-02T00:00:00.000Z',
        customerName: 'Customer',
        customerEmail: 'customer@example.com',
      },
    ]);
  });

  test('returns notifications scoped to the authenticated role', async () => {
    await testApiHandler({
      appHandler: { GET },
      test: async ({ fetch }) => {
        const response = await fetch();

        expect(response.status).toBe(200);
        expect(await response.json()).toHaveLength(1);
        expect(orderService.getNotifications).toHaveBeenCalledWith(
          'employee-1',
          'EMPLOYEE',
        );
      },
    });
  });

  test('requires authentication', async () => {
    mockAuth.mockResolvedValue(null);

    await testApiHandler({
      appHandler: { GET },
      test: async ({ fetch }) => {
        const response = await fetch();
        expect(response.status).toBe(401);
        expect(orderService.getNotifications).not.toHaveBeenCalled();
      },
    });
  });
});
