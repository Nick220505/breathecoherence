import { revalidatePath } from 'next/cache';
import { testApiHandler } from 'next-test-api-route-handler';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { CategoryNameAlreadyExistsError } from '@/features/categories/errors';
import { categoryService } from '@/features/categories/service';

import { GET, POST } from './route';

vi.mock('server-only', () => ({}));
vi.mock('@/i18n/routing', () => ({
  routing: {
    defaultLocale: 'en',
    locales: ['en', 'es'],
  },
}));

vi.mock('@/features/categories/service', () => ({
  categoryService: {
    getAll: vi.fn(),
    create: vi.fn(),
  },
}));

vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));

const mockGetSession = vi.hoisted(() => vi.fn());

vi.mock('@/features/auth/service', () => ({
  authService: { getSession: mockGetSession },
}));

describe('Categories API Route', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(categoryService.getAll).mockResolvedValue([
      {
        id: 'cat-1',
        name: 'Electronics',
        defaultName: 'Electronics',
        description: 'Electronic devices and accessories',
        slug: null,
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
        updatedAt: new Date('2026-01-01T00:00:00.000Z'),
      },
    ]);
  });

  describe('GET', () => {
    test('returns all categories (public endpoint)', async () => {
      await testApiHandler({
        appHandler: { GET },
        url: '/api/categories?locale=es',
        test: async ({ fetch }) => {
          const response = await fetch();

          expect(response.status).toBe(200);
          expect(await response.json()).toHaveLength(1);
          expect(categoryService.getAll).toHaveBeenCalledWith('es');
        },
      });
    });

    test('falls back to the default locale without a locale parameter', async () => {
      await testApiHandler({
        appHandler: { GET },
        test: async ({ fetch }) => {
          const response = await fetch();

          expect(response.status).toBe(200);
          expect(categoryService.getAll).toHaveBeenCalledWith('en');
        },
      });
    });

    test('handles service errors', async () => {
      vi.mocked(categoryService.getAll).mockRejectedValue(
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
      vi.mocked(categoryService.create).mockResolvedValue({
        id: 'cat-2',
        name: 'Books',
        description: 'Books and literature',
        slug: null,
        createdAt: new Date('2026-01-02T00:00:00.000Z'),
        updatedAt: new Date('2026-01-02T00:00:00.000Z'),
      });
    });

    test('creates a category with admin role', async () => {
      await testApiHandler({
        appHandler: { POST },
        url: '/api/categories?locale=es',
        test: async ({ fetch }) => {
          const response = await fetch({
            method: 'POST',
            body: JSON.stringify({
              name: 'Books',
              description: 'Books and literature',
            }),
          });

          expect(response.status).toBe(201);
          expect(revalidatePath).toHaveBeenCalledWith('/', 'layout');
          const json = await response.json();
          expect(json.name).toBe('Books');
          expect(categoryService.create).toHaveBeenCalledWith(
            expect.objectContaining({ name: 'Books' }),
            'es',
          );
        },
      });
    });

    test('returns 409 when the category name already exists', async () => {
      vi.mocked(categoryService.create).mockRejectedValue(
        new CategoryNameAlreadyExistsError(),
      );

      await testApiHandler({
        appHandler: { POST },
        test: async ({ fetch }) => {
          const response = await fetch({
            method: 'POST',
            body: JSON.stringify({
              name: 'Books',
              description: 'Books and literature',
            }),
          });

          expect(response.status).toBe(409);
          const json = await response.json();
          expect(json.errorCode).toBe('CategoryNameAlreadyExistsError');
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
              name: 'Books',
              description: 'Books and literature',
            }),
          });

          expect(response.status).toBe(401);
          expect(categoryService.create).not.toHaveBeenCalled();
        },
      });
    });

    test('requires admin role', async () => {
      mockGetSession.mockResolvedValue({
        user: { id: 'user-1', role: 'EMPLOYEE' },
      });

      await testApiHandler({
        appHandler: { POST },
        test: async ({ fetch }) => {
          const response = await fetch({
            method: 'POST',
            body: JSON.stringify({
              name: 'Books',
              description: 'Books and literature',
            }),
          });

          expect(response.status).toBe(403);
          expect(categoryService.create).not.toHaveBeenCalled();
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
            }),
          });

          expect(response.status).toBe(400);
          const json = await response.json();
          expect(json).toHaveProperty('error');
          expect(json).toHaveProperty('details');
          expect(categoryService.create).not.toHaveBeenCalled();
        },
      });
    });

    test('handles service errors', async () => {
      vi.mocked(categoryService.create).mockRejectedValue(
        new Error('Database error'),
      );

      await testApiHandler({
        appHandler: { POST },
        test: async ({ fetch }) => {
          const response = await fetch({
            method: 'POST',
            body: JSON.stringify({
              name: 'Books',
              description: 'Books and literature',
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
