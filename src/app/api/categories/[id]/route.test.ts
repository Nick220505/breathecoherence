import { revalidatePath } from 'next/cache';
import { testApiHandler } from 'next-test-api-route-handler';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import {
  CategoryHasProductsError,
  CategoryNameAlreadyExistsError,
  CategoryNotFoundError,
} from '@/features/categories/errors';
import { categoryService } from '@/features/categories/service';

import { GET, PUT, DELETE } from './route';

vi.mock('server-only', () => ({}));
vi.mock('@/i18n/routing', () => ({
  routing: {
    defaultLocale: 'en',
    locales: ['en', 'es'],
  },
}));

vi.mock('@/features/categories/service', () => ({
  categoryService: {
    getById: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
}));

vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));

const mockGetSession = vi.hoisted(() => vi.fn());

vi.mock('@/features/auth/service', () => ({
  authService: { getSession: mockGetSession },
}));

describe('Categories [id] API Route', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(categoryService.getById).mockResolvedValue({
      id: 'cat-1',
      name: 'Electronics',
      description: 'Electronic devices and accessories',
      slug: null,
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    });
  });

  describe('GET', () => {
    test('returns category by ID (public endpoint)', async () => {
      await testApiHandler({
        appHandler: { GET },
        params: { id: 'cat-1' },
        url: '/api/categories/cat-1?locale=es',
        test: async ({ fetch }) => {
          const response = await fetch();

          expect(response.status).toBe(200);
          const json = await response.json();
          expect(json.id).toBe('cat-1');
          expect(categoryService.getById).toHaveBeenCalledWith('cat-1', 'es');
        },
      });
    });

    test('falls back to the default locale without a locale parameter', async () => {
      await testApiHandler({
        appHandler: { GET },
        params: { id: 'cat-1' },
        test: async ({ fetch }) => {
          const response = await fetch();

          expect(response.status).toBe(200);
          expect(categoryService.getById).toHaveBeenCalledWith('cat-1', 'en');
        },
      });
    });

    test('returns 404 when category not found', async () => {
      vi.mocked(categoryService.getById).mockRejectedValue(
        new CategoryNotFoundError(),
      );

      await testApiHandler({
        appHandler: { GET },
        params: { id: 'nonexistent' },
        test: async ({ fetch }) => {
          const response = await fetch();

          expect(response.status).toBe(404);
          const json = await response.json();
          expect(json).toHaveProperty('error');
          expect(json.errorCode).toBe('CategoryNotFoundError');
        },
      });
    });

    test('handles service errors', async () => {
      vi.mocked(categoryService.getById).mockRejectedValue(
        new Error('Database error'),
      );

      await testApiHandler({
        appHandler: { GET },
        params: { id: 'cat-1' },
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
      vi.mocked(categoryService.update).mockResolvedValue({
        id: 'cat-1',
        name: 'Updated Electronics',
        description: 'Updated description',
        slug: null,
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
        updatedAt: new Date('2026-01-02T00:00:00.000Z'),
      });
    });

    test('updates category with admin role', async () => {
      await testApiHandler({
        appHandler: { PUT },
        params: { id: 'cat-1' },
        url: '/api/categories/cat-1?locale=es',
        test: async ({ fetch }) => {
          const response = await fetch({
            method: 'PUT',
            body: JSON.stringify({
              name: 'Updated Electronics',
              description: 'Updated description',
            }),
          });

          expect(response.status).toBe(200);
          expect(revalidatePath).toHaveBeenCalledWith('/', 'layout');
          const json = await response.json();
          expect(json.name).toBe('Updated Electronics');
          expect(categoryService.update).toHaveBeenCalledWith(
            'cat-1',
            expect.objectContaining({ name: 'Updated Electronics' }),
            'es',
          );
        },
      });
    });

    test('requires authentication', async () => {
      mockGetSession.mockResolvedValue(null);

      await testApiHandler({
        appHandler: { PUT },
        params: { id: 'cat-1' },
        test: async ({ fetch }) => {
          const response = await fetch({
            method: 'PUT',
            body: JSON.stringify({
              name: 'Updated Electronics',
              description: 'Updated description',
            }),
          });

          expect(response.status).toBe(401);
          expect(categoryService.update).not.toHaveBeenCalled();
        },
      });
    });

    test('requires admin role', async () => {
      mockGetSession.mockResolvedValue({
        user: { id: 'user-1', role: 'EMPLOYEE' },
      });

      await testApiHandler({
        appHandler: { PUT },
        params: { id: 'cat-1' },
        test: async ({ fetch }) => {
          const response = await fetch({
            method: 'PUT',
            body: JSON.stringify({
              name: 'Updated Electronics',
              description: 'Updated description',
            }),
          });

          expect(response.status).toBe(403);
          expect(categoryService.update).not.toHaveBeenCalled();
        },
      });
    });

    test('validates request body', async () => {
      await testApiHandler({
        appHandler: { PUT },
        params: { id: 'cat-1' },
        test: async ({ fetch }) => {
          const response = await fetch({
            method: 'PUT',
            body: JSON.stringify({
              name: 'AB',
              description: 'Short',
            }),
          });

          expect(response.status).toBe(400);
          const json = await response.json();
          expect(json).toHaveProperty('error');
          expect(json).toHaveProperty('details');
          expect(categoryService.update).not.toHaveBeenCalled();
        },
      });
    });

    test('returns 404 when category not found', async () => {
      vi.mocked(categoryService.update).mockRejectedValue(
        new CategoryNotFoundError(),
      );

      await testApiHandler({
        appHandler: { PUT },
        params: { id: 'nonexistent' },
        test: async ({ fetch }) => {
          const response = await fetch({
            method: 'PUT',
            body: JSON.stringify({
              name: 'Updated Electronics',
              description: 'Updated description',
            }),
          });

          expect(response.status).toBe(404);
          const json = await response.json();
          expect(json.errorCode).toBe('CategoryNotFoundError');
        },
      });
    });

    test('returns 409 when the category name already exists', async () => {
      vi.mocked(categoryService.update).mockRejectedValue(
        new CategoryNameAlreadyExistsError(),
      );

      await testApiHandler({
        appHandler: { PUT },
        params: { id: 'cat-1' },
        test: async ({ fetch }) => {
          const response = await fetch({
            method: 'PUT',
            body: JSON.stringify({
              name: 'Updated Electronics',
              description: 'Updated description',
            }),
          });

          expect(response.status).toBe(409);
          const json = await response.json();
          expect(json.errorCode).toBe('CategoryNameAlreadyExistsError');
        },
      });
    });

    test('handles service errors', async () => {
      vi.mocked(categoryService.update).mockRejectedValue(
        new Error('Database error'),
      );

      await testApiHandler({
        appHandler: { PUT },
        params: { id: 'cat-1' },
        test: async ({ fetch }) => {
          const response = await fetch({
            method: 'PUT',
            body: JSON.stringify({
              name: 'Updated Electronics',
              description: 'Updated description',
            }),
          });

          expect(response.status).toBe(500);
          const json = await response.json();
          expect(json).toHaveProperty('error');
        },
      });
    });
  });

  describe('DELETE', () => {
    beforeEach(() => {
      mockGetSession.mockResolvedValue({
        user: { id: 'admin-1', role: 'ADMIN' },
      });
      vi.mocked(categoryService.delete).mockResolvedValue({
        id: 'cat-1',
        name: 'Electronics',
        description: 'Electronic devices and accessories',
        slug: null,
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
        updatedAt: new Date('2026-01-01T00:00:00.000Z'),
      });
    });

    test('deletes category with admin role', async () => {
      await testApiHandler({
        appHandler: { DELETE },
        params: { id: 'cat-1' },
        url: '/api/categories/cat-1?locale=es',
        test: async ({ fetch }) => {
          const response = await fetch({ method: 'DELETE' });

          expect(response.status).toBe(204);
          expect(revalidatePath).toHaveBeenCalledWith('/', 'layout');
          expect(await response.text()).toBe('');
          expect(categoryService.delete).toHaveBeenCalledWith('cat-1', 'es');
        },
      });
    });

    test('requires authentication', async () => {
      mockGetSession.mockResolvedValue(null);

      await testApiHandler({
        appHandler: { DELETE },
        params: { id: 'cat-1' },
        test: async ({ fetch }) => {
          const response = await fetch({ method: 'DELETE' });

          expect(response.status).toBe(401);
          expect(categoryService.delete).not.toHaveBeenCalled();
        },
      });
    });

    test('requires admin role', async () => {
      mockGetSession.mockResolvedValue({
        user: { id: 'user-1', role: 'EMPLOYEE' },
      });

      await testApiHandler({
        appHandler: { DELETE },
        params: { id: 'cat-1' },
        test: async ({ fetch }) => {
          const response = await fetch({ method: 'DELETE' });

          expect(response.status).toBe(403);
          expect(categoryService.delete).not.toHaveBeenCalled();
        },
      });
    });

    test('returns 404 when category not found', async () => {
      vi.mocked(categoryService.delete).mockRejectedValue(
        new CategoryNotFoundError(),
      );

      await testApiHandler({
        appHandler: { DELETE },
        params: { id: 'nonexistent' },
        test: async ({ fetch }) => {
          const response = await fetch({ method: 'DELETE' });

          expect(response.status).toBe(404);
          const json = await response.json();
          expect(json.errorCode).toBe('CategoryNotFoundError');
        },
      });
    });

    test('returns 409 when category has products', async () => {
      vi.mocked(categoryService.delete).mockRejectedValue(
        new CategoryHasProductsError(),
      );

      await testApiHandler({
        appHandler: { DELETE },
        params: { id: 'cat-1' },
        test: async ({ fetch }) => {
          const response = await fetch({ method: 'DELETE' });

          expect(response.status).toBe(409);
          const json = await response.json();
          expect(json.errorCode).toBe('CategoryHasProductsError');
        },
      });
    });

    test('handles service errors', async () => {
      vi.mocked(categoryService.delete).mockRejectedValue(
        new Error('Database error'),
      );

      await testApiHandler({
        appHandler: { DELETE },
        params: { id: 'cat-1' },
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
