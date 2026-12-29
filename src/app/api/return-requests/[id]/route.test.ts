import { testApiHandler } from 'next-test-api-route-handler';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { orderService } from '@/features/orders/service';

import { PATCH } from './route';

vi.mock('@/features/orders/service', () => ({
  orderService: { resolveReturnRequest: vi.fn() },
}));

const mockGetSession = vi.hoisted(() => vi.fn());

vi.mock('@/features/auth/service', () => ({
  authService: { getSession: mockGetSession },
}));

describe('Return request decision API Route', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetSession.mockResolvedValue({
      user: { id: 'employee-1', role: 'EMPLOYEE' },
      session: { createdAt: new Date() },
    });
    vi.mocked(orderService.resolveReturnRequest).mockResolvedValue({
      id: 'return-1',
      orderId: 'order-1',
      requesterId: 'user-1',
      type: 'RETURN',
      reason: 'The item arrived damaged',
      status: 'APPROVED',
      reviewedById: 'employee-1',
      reviewedAt: new Date('2026-01-03T00:00:00Z'),
      createdAt: new Date('2026-01-02T00:00:00Z'),
      updatedAt: new Date('2026-01-03T00:00:00Z'),
      refund: {
        id: 'refund-1',
        orderId: 'order-1',
        amountCents: 2650,
        status: 'SUCCEEDED',
        failureReason: null,
        createdAt: new Date('2026-01-03T00:00:00Z'),
        provider: 'STRIPE',
        isSent: true,
      },
    });
  });

  test('allows an employee to approve a return request', async () => {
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
        expect(await response.json()).toMatchObject({
          refund: { amountCents: 2650, status: 'SUCCEEDED' },
        });
        expect(orderService.resolveReturnRequest).toHaveBeenCalledWith(
          'return-1',
          'employee-1',
          { status: 'APPROVED' },
        );
      },
    });
  });

  test.each([
    { decision: 'APPROVED', expectedStatus: 403 },
    { decision: 'REJECTED', expectedStatus: 200 },
  ])(
    'answers $expectedStatus to $decision without a recent password',
    async ({ decision, expectedStatus }) => {
      mockGetSession.mockResolvedValue({
        user: { id: 'employee-1', role: 'EMPLOYEE' },
        session: { createdAt: new Date(Date.now() - 16 * 60 * 1_000) },
      });

      await testApiHandler({
        appHandler: { PATCH },
        params: { id: 'return-1' },
        test: async ({ fetch }) => {
          const { status } = await fetch({
            method: 'PATCH',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ status: decision }),
          });

          expect(status).toBe(expectedStatus);
        },
      });
    },
  );

  test('does not allow a customer to decide a return request', async () => {
    mockGetSession.mockResolvedValue({ user: { id: 'user-1', role: 'USER' } });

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
