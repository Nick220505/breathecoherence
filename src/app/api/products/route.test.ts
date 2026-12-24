import { revalidatePath } from 'next/cache';
import { testApiHandler } from 'next-test-api-route-handler';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { ProductNameAlreadyExistsError } from '@/features/products/errors';
import { productService } from '@/features/products/service';

import { GET, POST } from './route';

vi.mock('server-only', () => ({}));
vi.mock('@/i18n/routing', () => ({
  routing: {
    defaultLocale: 'en',
    locales: ['en', 'es'],
  },
}));

vi.mock('@/features/products/service', () => ({
  productService: {
    getActive: vi.fn(),
    create: vi.fn(),
  },
}));

vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));

const mockGetSession = vi.hoisted(() => vi.fn());

vi.mock('@/features/auth/service', () => ({
  authService: { getSession: mockGetSession },
}));

describe('Products API Route', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(productService.getActive).mockResolvedValue([
      {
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
      },
    ]);
  });

  describe('GET', () => {
    test('returns all products (public endpoint)', async () => {
      await testApiHandler({
        appHandler: { GET },
        url: '/api/products?locale=es',
        test: async ({ fetch }) => {
          const response = await fetch();

          expect(response.status).toBe(200);
          expect(await response.json()).toHaveLength(1);
          expect(productService.getActive).toHaveBeenCalledWith('es');
        },
      });
    });

    test('falls back to the default locale without a locale parameter', async () => {
      await testApiHandler({
        appHandler: { GET },
        test: async ({ fetch }) => {
          const response = await fetch();

          expect(response.status).toBe(200);
          expect(productService.getActive).toHaveBeenCalledWith('en');
        },
      });
    });

    test('handles service errors', async () => {
      vi.mocked(productService.getActive).mockRejectedValue(
        new Error('Database error'),
      );

      await testApiHandler({
        appHandler: { GET },
        test: async ({ fetch }) => {
          const response = await fetch();

          expect(response.status).toBe(500);
          const json = await response.json();
          expect(json).toHaveProperty('error');
        },
      });
    });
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
        imageBase64: null,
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
                imageBase64: null,
              }),
            });

            expect(response.status).toBe(201);
            expect(revalidatePath).toHaveBeenCalledWith('/', 'layout');
            const json = await response.json();
            expect(json.name).toBe('Product 2');
            expect(productService.create).toHaveBeenCalledWith(
              expect.objectContaining({ name: 'Product 2' }),
              'es',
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
              imageBase64: null,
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
              imageBase64: null,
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
              imageBase64: null,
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
});
