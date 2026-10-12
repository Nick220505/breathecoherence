import { beforeEach, describe, expect, test, vi } from 'vitest';
import { testApiHandler } from 'next-test-api-route-handler';

import { PATCH } from './route';
import { orderService } from '@/features/orders/service';

vi.mock('@/features/orders/service', () => ({
  orderService: { resolveReturnRequest: vi.fn() },
}));
vi.mock('next/cache', () => ({ revalidateTag: vi.fn() }));

const mockAuth = vi.hoisted(() => vi.fn());

vi.mock('@/auth', () => ({ auth: mockAuth }));

describe('Return request decision API Route', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuth.mockResolvedValue({
      user: { id: 'employee-1', role: 'EMPLOYEE' },
    });
    vi.mocked(orderService.resolveReturnRequest).mockResolvedValue({
      id: 'return-1',
      orderId: 'order-1',
      requesterId: 'user-1',
      reason: 'The item arrived damaged',
      status: 'APPROVED',
      reviewedById: 'employee-1',
      reviewedAt: new Date('2026-01-03T00:00:00Z'),
      createdAt: new Date('2026-01-02T00:00:00Z'),
      updatedAt: new Date('2026-01-03T00:00:00Z'),
    });
  });

  test('allows an employee to approve a return request', async () => {
    const { revalidateTag } = await import('next/cache');

    await testApiHandler({
      appHandler: { PATCH },
      params: { id: 'return-1' },
      test: async ({ fetch }) => {
        const response = await fetch({
          method: 'PATCH',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ status: 'APPROVED' }),
        });

        expect(response.status).toBe(200);
        expect(orderService.resolveReturnRequest).toHaveBeenCalledWith(
          'return-1',
          'employee-1',
          { status: 'APPROVED' },
        );
        expect(revalidateTag).toHaveBeenCalledWith('orders', 'max');
      },
    });
  });

  test('does not allow a customer to decide a return request', async () => {
    mockAuth.mockResolvedValue({ user: { id: 'user-1', role: 'USER' } });

    await testApiHandler({
      appHandler: { PATCH },
      params: { id: 'return-1' },
      test: async ({ fetch }) => {
        const response = await fetch({
          method: 'PATCH',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ status: 'APPROVED' }),
        });

        expect(response.status).toBe(403);
        expect(orderService.resolveReturnRequest).not.toHaveBeenCalled();
      },
    });
  });
});
