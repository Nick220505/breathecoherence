import { testApiHandler } from 'next-test-api-route-handler';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { ProductNameAlreadyExistsError } from '@/features/products/errors';
import { productService } from '@/features/products/service';

import { POST } from './route';

vi.mock('server-only', () => ({}));
vi.mock('@/i18n/routing', () => ({
  routing: {
    defaultLocale: 'en',
    locales: ['en', 'es'],
  },
}));

vi.mock('@/features/products/service', () => ({
  productService: {
    create: vi.fn(),
  },
}));

const mockGetSession = vi.hoisted(() => vi.fn());

vi.mock('@/features/auth/service', () => ({
  authService: { getSession: mockGetSession },
}));

describe('Products API Route', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('POST', () => {
    beforeEach(() => {
      mockGetSession.mockResolvedValue({
        user: { id: 'admin-1', role: 'ADMIN' },
      });
      vi.mocked(productService.create).mockResolvedValue({
        id: 'prod-2',
        name: 'Product 2',
        description: 'Product 2 description',
        priceCents: 20_000,
        stock: 20,
        minStock: 5,
        isActive: true,
        categoryId: 'cat-1',
        imageUrl: null,
        createdAt: new Date('2026-01-02T00:00:00.000Z'),
        updatedAt: new Date('2026-01-02T00:00:00.000Z'),
      });
    });

    test.each(['ADMIN', 'EMPLOYEE'])(
      'creates a product as %s',
      async (role) => {
        mockGetSession.mockResolvedValue({ user: { id: 'staff-1', role } });

        await testApiHandler({
          appHandler: { POST },
          url: '/api/products?locale=es',
          test: async ({ fetch }) => {
            const response = await fetch({
              method: 'POST',
              body: JSON.stringify({
                name: 'Product 2',
                description: 'Product 2 description',
                priceCents: 20_000,
                stock: 20,
                minStock: 5,
                categoryId: 'cat-1',
                image: null,
              }),
            });

            expect(response.status).toBe(201);
            const json = await response.json();
            expect(json.name).toBe('Product 2');
            expect(productService.create).toHaveBeenCalledWith(
              expect.objectContaining({ name: 'Product 2' }),
              'es',
              'staff-1',
            );
          },
        });
      },
    );

    test('returns 409 when the product name already exists', async () => {
      vi.mocked(productService.create).mockRejectedValue(
        new ProductNameAlreadyExistsError(),
      );

      await testApiHandler({
        appHandler: { POST },
        test: async ({ fetch }) => {
          const response = await fetch({
            method: 'POST',
            body: JSON.stringify({
              name: 'Product 2',
              description: 'Product 2 description',
              priceCents: 20_000,
              stock: 20,
              minStock: 5,
              categoryId: 'cat-1',
              image: null,
            }),
          });

          expect(response.status).toBe(409);
          const json = await response.json();
          expect(json.errorCode).toBe('ProductNameAlreadyExistsError');
        },
      });
    });

    test('requires authentication', async () => {
      mockGetSession.mockResolvedValue(null);

      await testApiHandler({
        appHandler: { POST },
        test: async ({ fetch }) => {
          const response = await fetch({
            method: 'POST',
            body: JSON.stringify({
              name: 'Product 2',
              description: 'Product 2 description',
              priceCents: 20_000,
              stock: 20,
              minStock: 5,
              categoryId: 'cat-1',
              image: null,
            }),
          });

          expect(response.status).toBe(401);
          expect(productService.create).not.toHaveBeenCalled();
        },
      });
    });

    test('requires staff role', async () => {
      mockGetSession.mockResolvedValue({
        user: { id: 'user-1', role: 'USER' },
      });

      await testApiHandler({
        appHandler: { POST },
        test: async ({ fetch }) => {
          const response = await fetch({
            method: 'POST',
            body: JSON.stringify({
              name: 'Product 2',
              description: 'Product 2 description',
              priceCents: 20_000,
              stock: 20,
              minStock: 5,
              categoryId: 'cat-1',
              image: null,
            }),
          });

          expect(response.status).toBe(403);
          expect(productService.create).not.toHaveBeenCalled();
        },
      });
    });

    test('validates request body', async () => {
      await testApiHandler({
        appHandler: { POST },
        test: async ({ fetch }) => {
          const response = await fetch({
            method: 'POST',
            body: JSON.stringify({
              name: 'AB',
              description: 'Short',
              priceCents: -10,
              stock: -5,
            }),
          });

          expect(response.status).toBe(400);
          const json = await response.json();
          expect(json).toHaveProperty('error');
          expect(json).toHaveProperty('details');
          expect(productService.create).not.toHaveBeenCalled();
        },
      });
    });

    test('handles service errors', async () => {
      vi.mocked(productService.create).mockRejectedValue(
        new Error('Database error'),
      );

      await testApiHandler({
        appHandler: { POST },
        test: async ({ fetch }) => {
          const response = await fetch({
            method: 'POST',
            body: JSON.stringify({
              name: 'Product 2',
              description: 'Product 2 description',
              priceCents: 20_000,
              stock: 20,
              minStock: 5,
              categoryId: 'cat-1',
              image: null,
            }),
          });

          expect(response.status).toBe(500);
          const json = await response.json();
          expect(json).toHaveProperty('error');
        },
      });
    });
  });
});
