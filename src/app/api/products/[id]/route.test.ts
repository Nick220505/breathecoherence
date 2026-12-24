import { revalidatePath } from 'next/cache';
import { testApiHandler } from 'next-test-api-route-handler';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import {
  ProductHasOrdersError,
  ProductNameAlreadyExistsError,
  ProductNotFoundError,
  ProductStockChangedError,
} from '@/features/products/errors';
import { productService } from '@/features/products/service';

import { GET, PUT, PATCH, DELETE } from './route';

vi.mock('server-only', () => ({}));
vi.mock('@/i18n/routing', () => ({
  routing: {
    defaultLocale: 'en',
    locales: ['en', 'es'],
  },
}));

vi.mock('@/features/products/service', () => ({
  productService: {
    getActiveById: vi.fn(),
    update: vi.fn(),
    updateStatus: vi.fn(),
    delete: vi.fn(),
  },
}));

vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));

const mockGetSession = vi.hoisted(() => vi.fn());

vi.mock('@/features/auth/service', () => ({
  authService: { getSession: mockGetSession },
}));

describe('Products [id] API Route', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(productService.getActiveById).mockResolvedValue({
      id: 'prod-1',
      name: 'Product 1',
      description: 'Product description',
      priceCents: 10_000,
      stock: 10,
      minStock: 5,
      isActive: true,
      categoryId: 'cat-1',
      imageBase64: null,
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T00:00:00.000Z'),
      category: {
        id: 'cat-1',
        name: 'Electronics',
        defaultName: 'Electronics',
        description: 'Electronic devices',
        slug: null,
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
        updatedAt: new Date('2026-01-01T00:00:00.000Z'),
      },
    });
  });

  describe('GET', () => {
    test('returns product by ID (public endpoint)', async () => {
      await testApiHandler({
        appHandler: { GET },
        params: { id: 'prod-1' },
        url: '/api/products/prod-1?locale=es',
        test: async ({ fetch }) => {
          const response = await fetch();

          expect(response.status).toBe(200);
          const json = await response.json();
          expect(json.id).toBe('prod-1');
          expect(productService.getActiveById).toHaveBeenCalledWith(
            'prod-1',
            'es',
          );
        },
      });
    });

    test('falls back to the default locale without a locale parameter', async () => {
      await testApiHandler({
        appHandler: { GET },
        params: { id: 'prod-1' },
        test: async ({ fetch }) => {
          const response = await fetch();

          expect(response.status).toBe(200);
          expect(productService.getActiveById).toHaveBeenCalledWith(
            'prod-1',
            'en',
          );
        },
      });
    });

    test('returns 404 when product not found', async () => {
      vi.mocked(productService.getActiveById).mockRejectedValue(
        new ProductNotFoundError(),
      );

      await testApiHandler({
        appHandler: { GET },
        params: { id: 'nonexistent' },
        test: async ({ fetch }) => {
          const response = await fetch();

          expect(response.status).toBe(404);
          const json = await response.json();
          expect(json).toHaveProperty('error');
          expect(json.errorCode).toBe('ProductNotFoundError');
        },
      });
    });

    test('handles service errors', async () => {
      vi.mocked(productService.getActiveById).mockRejectedValue(
        new Error('Database error'),
      );

      await testApiHandler({
        appHandler: { GET },
        params: { id: 'prod-1' },
        test: async ({ fetch }) => {
          const response = await fetch();

          expect(response.status).toBe(500);
          const json = await response.json();
          expect(json).toHaveProperty('error');
        },
      });
    });
  });

  describe('PUT', () => {
    beforeEach(() => {
      mockGetSession.mockResolvedValue({
        user: { id: 'admin-1', role: 'ADMIN' },
      });
      vi.mocked(productService.update).mockResolvedValue({
        id: 'prod-1',
        name: 'Updated Product',
        description: 'Updated description',
        priceCents: 15_000,
        stock: 15,
        minStock: 5,
        isActive: true,
        categoryId: 'cat-1',
        imageBase64: null,
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
        updatedAt: new Date('2026-01-02T00:00:00.000Z'),
      });
    });

    test.each(['ADMIN', 'EMPLOYEE'])(
      'updates a product as %s',
      async (role) => {
        mockGetSession.mockResolvedValue({ user: { id: 'staff-1', role } });

        await testApiHandler({
          appHandler: { PUT },
          params: { id: 'prod-1' },
          url: '/api/products/prod-1?locale=es',
          test: async ({ fetch }) => {
            const response = await fetch({
              method: 'PUT',
              body: JSON.stringify({
                name: 'Updated Product',
                description: 'Updated description',
                priceCents: 15_000,
                stockChange: { from: 10, to: 15 },
                minStock: 5,
                categoryId: 'cat-1',
                imageBase64: null,
              }),
            });

            expect(response.status).toBe(200);
            expect(revalidatePath).toHaveBeenCalledWith('/', 'layout');
            const json = await response.json();
            expect(json.name).toBe('Updated Product');
            expect(productService.update).toHaveBeenCalledWith(
              'prod-1',
              expect.objectContaining({
                name: 'Updated Product',
                stockChange: { from: 10, to: 15 },
              }),
              'es',
            );
          },
        });
      },
    );

    test('requires authentication', async () => {
      mockGetSession.mockResolvedValue(null);

      await testApiHandler({
        appHandler: { PUT },
        params: { id: 'prod-1' },
        test: async ({ fetch }) => {
          const response = await fetch({
            method: 'PUT',
            body: JSON.stringify({
              name: 'Updated Product',
              description: 'Updated description',
              priceCents: 15_000,
              stockChange: { from: 10, to: 15 },
              minStock: 5,
              categoryId: 'cat-1',
              imageBase64: null,
            }),
          });

          expect(response.status).toBe(401);
          expect(productService.update).not.toHaveBeenCalled();
        },
      });
    });

    test('requires staff role', async () => {
      mockGetSession.mockResolvedValue({
        user: { id: 'user-1', role: 'USER' },
      });

      await testApiHandler({
        appHandler: { PUT },
        params: { id: 'prod-1' },
        test: async ({ fetch }) => {
          const response = await fetch({
            method: 'PUT',
            body: JSON.stringify({
              name: 'Updated Product',
              description: 'Updated description',
              priceCents: 15_000,
              stockChange: { from: 10, to: 15 },
              minStock: 5,
              categoryId: 'cat-1',
              imageBase64: null,
            }),
          });

          expect(response.status).toBe(403);
          expect(productService.update).not.toHaveBeenCalled();
        },
      });
    });

    test('validates request body', async () => {
      await testApiHandler({
        appHandler: { PUT },
        params: { id: 'prod-1' },
        test: async ({ fetch }) => {
          const response = await fetch({
            method: 'PUT',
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
          expect(productService.update).not.toHaveBeenCalled();
        },
      });
    });

    test('returns 404 when product not found', async () => {
      vi.mocked(productService.update).mockRejectedValue(
        new ProductNotFoundError(),
      );

      await testApiHandler({
        appHandler: { PUT },
        params: { id: 'nonexistent' },
        test: async ({ fetch }) => {
          const response = await fetch({
            method: 'PUT',
            body: JSON.stringify({
              name: 'Updated Product',
              description: 'Updated description',
              priceCents: 15_000,
              stockChange: { from: 10, to: 15 },
              minStock: 5,
              categoryId: 'cat-1',
              imageBase64: null,
            }),
          });

          expect(response.status).toBe(404);
          const json = await response.json();
          expect(json.errorCode).toBe('ProductNotFoundError');
        },
      });
    });

    test.each([
      new ProductNameAlreadyExistsError(),
      new ProductStockChangedError(),
    ])('returns 409 for $name', async (conflictError) => {
      vi.mocked(productService.update).mockRejectedValue(conflictError);

      await testApiHandler({
        appHandler: { PUT },
        params: { id: 'prod-1' },
        test: async ({ fetch }) => {
          const response = await fetch({
            method: 'PUT',
            body: JSON.stringify({
              name: 'Updated Product',
              description: 'Updated description',
              priceCents: 15_000,
              stockChange: { from: 10, to: 15 },
              minStock: 5,
              categoryId: 'cat-1',
              imageBase64: null,
            }),
          });

          expect(response.status).toBe(409);
          const json = await response.json();
          expect(json.errorCode).toBe(conflictError.name);
          expect(revalidatePath).not.toHaveBeenCalled();
        },
      });
    });

    test('handles service errors', async () => {
      vi.mocked(productService.update).mockRejectedValue(
        new Error('Database error'),
      );

      await testApiHandler({
        appHandler: { PUT },
        params: { id: 'prod-1' },
        test: async ({ fetch }) => {
          const response = await fetch({
            method: 'PUT',
            body: JSON.stringify({
              name: 'Updated Product',
              description: 'Updated description',
              priceCents: 15_000,
              stockChange: { from: 10, to: 15 },
              minStock: 5,
              categoryId: 'cat-1',
              imageBase64: null,
            }),
          });

          expect(response.status).toBe(500);
          const json = await response.json();
          expect(json).toHaveProperty('error');
        },
      });
    });
  });

  describe('PATCH', () => {
    const updateStatus = (body: unknown, expectedStatus: number) =>
      testApiHandler({
        appHandler: { PATCH },
        params: { id: 'prod-1' },
        url: '/api/products/prod-1?locale=es',
        test: async ({ fetch }) => {
          const response = await fetch({
            method: 'PATCH',
            body: JSON.stringify(body),
          });
          expect(response.status).toBe(expectedStatus);
        },
      });

    beforeEach(() => {
      mockGetSession.mockResolvedValue({
        user: { id: 'admin-1', role: 'ADMIN' },
      });
      vi.mocked(productService.updateStatus).mockResolvedValue({
        id: 'prod-1',
        name: 'Product 1',
        description: 'Product description',
        priceCents: 10_000,
        stock: 10,
        minStock: 5,
        isActive: false,
        categoryId: 'cat-1',
        imageBase64: null,
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
        updatedAt: new Date('2026-01-02T00:00:00.000Z'),
      });
    });

    test('deactivates a product as an administrator', async () => {
      await updateStatus({ isActive: false }, 200);

      expect(productService.updateStatus).toHaveBeenCalledWith(
        'prod-1',
        { isActive: false },
        'es',
      );
      expect(revalidatePath).toHaveBeenCalledWith('/', 'layout');
    });

    test.each([
      [401, null],
      [403, { user: { id: 'employee-1', role: 'EMPLOYEE' } }],
    ])(
      'returns %i without an administrator session',
      async (status, session) => {
        mockGetSession.mockResolvedValue(session);

        await updateStatus({ isActive: false }, status);

        expect(productService.updateStatus).not.toHaveBeenCalled();
      },
    );

    test('rejects a body without a valid state', async () => {
      await updateStatus({ isActive: 'no' }, 400);

      expect(productService.updateStatus).not.toHaveBeenCalled();
    });

    test.each([
      [404, new ProductNotFoundError()],
      [500, new Error('Database error')],
    ])('returns %i when the service fails', async (status, error) => {
      vi.mocked(productService.updateStatus).mockRejectedValue(error);

      await updateStatus({ isActive: true }, status);

      expect(revalidatePath).not.toHaveBeenCalled();
    });
  });

  describe('DELETE', () => {
    beforeEach(() => {
      mockGetSession.mockResolvedValue({
        user: { id: 'admin-1', role: 'ADMIN' },
      });
      vi.mocked(productService.delete).mockResolvedValue({
        id: 'prod-1',
        name: 'Product 1',
        description: 'Product description',
        priceCents: 10_000,
        stock: 10,
        minStock: 5,
        isActive: true,
        categoryId: 'cat-1',
        imageBase64: null,
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
        updatedAt: new Date('2026-01-01T00:00:00.000Z'),
      });
    });

    test('deletes product with admin role', async () => {
      await testApiHandler({
        appHandler: { DELETE },
        params: { id: 'prod-1' },
        url: '/api/products/prod-1?locale=es',
        test: async ({ fetch }) => {
          const response = await fetch({ method: 'DELETE' });

          expect(response.status).toBe(204);
          expect(revalidatePath).toHaveBeenCalledWith('/', 'layout');
          expect(await response.text()).toBe('');
          expect(productService.delete).toHaveBeenCalledWith('prod-1', 'es');
        },
      });
    });

    test('requires authentication', async () => {
      mockGetSession.mockResolvedValue(null);

      await testApiHandler({
        appHandler: { DELETE },
        params: { id: 'prod-1' },
        test: async ({ fetch }) => {
          const response = await fetch({ method: 'DELETE' });

          expect(response.status).toBe(401);
          expect(productService.delete).not.toHaveBeenCalled();
        },
      });
    });

    test('requires admin role', async () => {
      mockGetSession.mockResolvedValue({
        user: { id: 'user-1', role: 'EMPLOYEE' },
      });

      await testApiHandler({
        appHandler: { DELETE },
        params: { id: 'prod-1' },
        test: async ({ fetch }) => {
          const response = await fetch({ method: 'DELETE' });

          expect(response.status).toBe(403);
          expect(productService.delete).not.toHaveBeenCalled();
        },
      });
    });

    test('returns 404 when product not found', async () => {
      vi.mocked(productService.delete).mockRejectedValue(
        new ProductNotFoundError(),
      );

      await testApiHandler({
        appHandler: { DELETE },
        params: { id: 'nonexistent' },
        test: async ({ fetch }) => {
          const response = await fetch({ method: 'DELETE' });

          expect(response.status).toBe(404);
          const json = await response.json();
          expect(json.errorCode).toBe('ProductNotFoundError');
        },
      });
    });

    test('returns 409 when product has orders', async () => {
      vi.mocked(productService.delete).mockRejectedValue(
        new ProductHasOrdersError(),
      );

      await testApiHandler({
        appHandler: { DELETE },
        params: { id: 'prod-1' },
        test: async ({ fetch }) => {
          const response = await fetch({ method: 'DELETE' });

          expect(response.status).toBe(409);
          const json = await response.json();
          expect(json.errorCode).toBe('ProductHasOrdersError');
        },
      });
    });

    test('handles service errors', async () => {
      vi.mocked(productService.delete).mockRejectedValue(
        new Error('Database error'),
      );

      await testApiHandler({
        appHandler: { DELETE },
        params: { id: 'prod-1' },
        test: async ({ fetch }) => {
          const response = await fetch({ method: 'DELETE' });

          expect(response.status).toBe(500);
          const json = await response.json();
          expect(json).toHaveProperty('error');
        },
      });
    });
  });
});
