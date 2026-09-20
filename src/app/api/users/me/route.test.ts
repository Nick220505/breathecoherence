import { describe, expect, test, vi, beforeEach } from 'vitest';
import { testApiHandler } from 'next-test-api-route-handler';
import { GET, PUT } from './route';
import { userService } from '@/features/users/service';
import { UserNotFoundError } from '@/features/users/errors';
import type { UserSummary } from '@/features/users/types';

vi.mock('server-only', () => ({}));
vi.mock('@/features/users/service');
vi.mock('next/cache', () => ({ revalidateTag: vi.fn() }));

const mockAuth = vi.hoisted(() => vi.fn());

vi.mock('@/auth', () => ({ auth: mockAuth }));

describe('Users Me API Route', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuth.mockResolvedValue({
      user: {
        id: '1',
        name: 'John Doe',
        email: 'john@example.com',
        role: 'USER',
      },
    });
  });

  describe('GET', () => {
    test('returns current user when authenticated', async () => {
      const mockUser: UserSummary = {
        id: '1',
        name: 'John Doe',
        email: 'john@example.com',
        role: 'USER',
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      vi.mocked(userService.getById).mockResolvedValue(mockUser);

      await testApiHandler({
        appHandler: { GET },
        test: async ({ fetch }) => {
          const response = await fetch();
          expect(response.status).toBe(200);
          const data = await response.json();
          expect(data.id).toBe('1');
          expect(data.name).toBe('John Doe');
          expect(userService.getById).toHaveBeenCalledWith('1');
        },
      });
    });

    test('returns 401 when not authenticated', async () => {
      mockAuth.mockResolvedValue(null);

      await testApiHandler({
        appHandler: { GET },
        test: async ({ fetch }) => {
          const response = await fetch();
          expect(response.status).toBe(401);
          const data = await response.json();
          expect(data.error).toBe('Authentication required');
          expect(userService.getById).not.toHaveBeenCalled();
        },
      });
    });

    test('returns 404 when user not found', async () => {
      vi.mocked(userService.getById).mockRejectedValue(new UserNotFoundError());

      await testApiHandler({
        appHandler: { GET },
        test: async ({ fetch }) => {
          const response = await fetch();
          expect(response.status).toBe(404);
          const data = await response.json();
          expect(data.error).toBe('User not found');
          expect(data.errorCode).toBe('UserNotFoundError');
        },
      });
    });

    test('returns 500 on service error', async () => {
      vi.mocked(userService.getById).mockRejectedValue(
        new Error('Database connection failed'),
      );

      const consoleErrorSpy = vi
        .spyOn(console, 'error')
        .mockImplementation(() => {});

      await testApiHandler({
        appHandler: { GET },
        test: async ({ fetch }) => {
          const response = await fetch();
          expect(response.status).toBe(500);
          const data = await response.json();
          expect(data.error).toBe('Failed to fetch account');
        },
      });

      consoleErrorSpy.mockRestore();
    });

    test('returns 200 for USER session (self endpoint)', async () => {
      mockAuth.mockResolvedValue({
        user: {
          id: '1',
          name: 'John Doe',
          email: 'john@example.com',
          role: 'USER',
        },
      });

      const mockUser: UserSummary = {
        id: '1',
        name: 'John Doe',
        email: 'john@example.com',
        role: 'USER',
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      vi.mocked(userService.getById).mockResolvedValue(mockUser);

      await testApiHandler({
        appHandler: { GET },
        test: async ({ fetch }) => {
          const response = await fetch();
          expect(response.status).toBe(200);
        },
      });
    });
  });

  describe('PUT', () => {
    test('updates current user when authenticated', async () => {
      const requestBody = {
        name: 'John Updated',
        email: 'john.updated@example.com',
      };

      const mockUpdatedUser: UserSummary = {
        id: '1',
        name: 'John Updated',
        email: 'john.updated@example.com',
        role: 'USER',
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      vi.mocked(userService.update).mockResolvedValue(mockUpdatedUser);

      await testApiHandler({
        appHandler: { PUT },
        test: async ({ fetch }) => {
          const response = await fetch({
            method: 'PUT',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify(requestBody),
          });
          expect(response.status).toBe(200);
          const data = await response.json();
          expect(data.name).toBe('John Updated');
          expect(data.email).toBe('john.updated@example.com');
          expect(userService.update).toHaveBeenCalledWith('1', requestBody);
        },
      });
    });

    test('returns 401 when not authenticated', async () => {
      mockAuth.mockResolvedValue(null);

      await testApiHandler({
        appHandler: { PUT },
        test: async ({ fetch }) => {
          const response = await fetch({
            method: 'PUT',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ name: 'John Updated' }),
          });
          expect(response.status).toBe(401);
          const data = await response.json();
          expect(data.error).toBe('Authentication required');
          expect(userService.update).not.toHaveBeenCalled();
        },
      });
    });

    test('returns 400 for invalid request body', async () => {
      const invalidBody = {
        name: '',
        email: 'invalid-email',
      };

      await testApiHandler({
        appHandler: { PUT },
        test: async ({ fetch }) => {
          const response = await fetch({
            method: 'PUT',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify(invalidBody),
          });
          expect(response.status).toBe(400);
          const data = await response.json();
          expect(data.error).toBe('Validation failed');
          expect(data.details).toBeDefined();
          expect(userService.update).not.toHaveBeenCalled();
        },
      });
    });

    test('returns 404 when user not found', async () => {
      const requestBody = {
        name: 'John Updated',
        email: 'john.updated@example.com',
      };

      vi.mocked(userService.update).mockRejectedValue(new UserNotFoundError());

      await testApiHandler({
        appHandler: { PUT },
        test: async ({ fetch }) => {
          const response = await fetch({
            method: 'PUT',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify(requestBody),
          });
          expect(response.status).toBe(404);
          const data = await response.json();
          expect(data.error).toBe('User not found');
          expect(data.errorCode).toBe('UserNotFoundError');
        },
      });
    });

    test('returns 500 on service error', async () => {
      const requestBody = {
        name: 'John Updated',
        email: 'john.updated@example.com',
      };

      vi.mocked(userService.update).mockRejectedValue(
        new Error('Database constraint violation'),
      );

      const consoleErrorSpy = vi
        .spyOn(console, 'error')
        .mockImplementation(() => {});

      await testApiHandler({
        appHandler: { PUT },
        test: async ({ fetch }) => {
          const response = await fetch({
            method: 'PUT',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify(requestBody),
          });
          expect(response.status).toBe(500);
          const data = await response.json();
          expect(data.error).toBe('Failed to update account');
        },
      });

      consoleErrorSpy.mockRestore();
    });

    test('returns 200 for USER session (self endpoint)', async () => {
      mockAuth.mockResolvedValue({
        user: {
          id: '1',
          name: 'John Doe',
          email: 'john@example.com',
          role: 'USER',
        },
      });

      const requestBody = {
        name: 'John Updated',
        email: 'john.updated@example.com',
      };

      const mockUpdatedUser: UserSummary = {
        id: '1',
        name: 'John Updated',
        email: 'john.updated@example.com',
        role: 'USER',
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      vi.mocked(userService.update).mockResolvedValue(mockUpdatedUser);

      await testApiHandler({
        appHandler: { PUT },
        test: async ({ fetch }) => {
          const response = await fetch({
            method: 'PUT',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify(requestBody),
          });
          expect(response.status).toBe(200);
        },
      });
    });
  });
});
