import { beforeEach, describe, expect, test, vi } from 'vitest';
import { testApiHandler } from 'next-test-api-route-handler';

import { POST } from './route';
import { orderService } from '@/features/orders/service';
import { productService } from '@/features/products/service';

vi.mock('server-only', () => ({}));
vi.mock('@/features/orders/service', () => ({
  orderService: {
    createOrder: vi.fn(),
    sendOrderConfirmationEmail: vi.fn(),
  },
}));
vi.mock('@/features/products/service', () => ({
  productService: {
    validateCartItems: vi.fn(),
  },
}));

const mockAuth = vi.hoisted(() => vi.fn());

vi.mock('@/auth', () => ({ auth: mockAuth }));

describe('Physical payment API Route', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuth.mockResolvedValue({
      user: {
        id: 'user-1',
        name: 'Customer',
        email: 'customer@example.com',
        role: 'USER',
      },
    });
    vi.mocked(productService.validateCartItems).mockResolvedValue([
      {
        id: 'custom-blend-uuid',
        productId: null,
        quantity: 1,
        name: 'Custom Blend (Olive Essence, Aspen Essence)',
        description: 'Base: water; Essences: Olive Essence, Aspen Essence',
        imageBase64: '/images/custom-blend.jpg',
        price: 19.99,
        customBlendEssenceIds: ['essence-1', 'essence-2'],
      },
    ]);
    vi.mocked(orderService.createOrder).mockResolvedValue({
      id: 'order-1',
      userId: 'user-1',
      status: 'PENDING',
      total: 21.19,
      createdAt: new Date('2026-01-01T00:00:00Z'),
      updatedAt: new Date('2026-01-01T00:00:00Z'),
    });
    vi.mocked(orderService.sendOrderConfirmationEmail).mockResolvedValue();
  });

  test('creates a physical order with the custom blend snapshot', async () => {
    await testApiHandler({
      appHandler: { POST },
      test: async ({ fetch }) => {
        const response = await fetch({
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            items: [
              {
                id: 'custom-blend-uuid',
                quantity: 1,
                customBlend: {
                  base: 'water',
                  essenceIds: ['essence-1', 'essence-2'],
                },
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
          }),
        });

        expect(response.status).toBe(201);
        expect(await response.json()).toEqual({
          orderId: 'order-1',
          status: 'PENDING',
          amount: 21.19,
        });
        expect(orderService.createOrder).toHaveBeenCalledWith('user-1', 21.19, [
          {
            productId: null,
            productName: 'Custom Blend (Olive Essence, Aspen Essence)',
            productDescription:
              'Base: water; Essences: Olive Essence, Aspen Essence',
            productImageBase64: '/images/custom-blend.jpg',
            customBlendEssenceIds: ['essence-1', 'essence-2'],
            quantity: 1,
            price: 19.99,
          },
        ]);
        expect(orderService.sendOrderConfirmationEmail).toHaveBeenCalledWith(
          expect.objectContaining({
            items: [
              {
                name: 'Custom Blend (Olive Essence, Aspen Essence)',
                price: 19.99,
                quantity: 1,
              },
            ],
          }),
        );
      },
    });
  });
});
