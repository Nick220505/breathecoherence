import { describe, expect, test, vi, beforeEach } from 'vitest';
import { testApiHandler } from 'next-test-api-route-handler';
import { GET, PUT, DELETE } from './route';
import { userService } from '@/features/users/service';
import { UserNotFoundError } from '@/features/users/errors';
import type { UserSummary } from '@/features/users/types';

vi.mock('server-only', () => ({}));
vi.mock('@/features/users/service');
vi.mock('next/cache', () => ({ revalidateTag: vi.fn() }));

const mockAuth = vi.hoisted(() => vi.fn());

vi.mock('@/auth', () => ({ auth: mockAuth }));

describe('Users [id] API Route', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuth.mockResolvedValue({
      user: {
        id: '1',
        name: 'John Doe',
        email: 'john@example.com',
        role: 'ADMIN',
      },
    });
  });

  describe('GET', () => {
    test('returns user by id successfully', async () => {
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
        params: { id: '1' },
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

    test('returns 404 when user not found', async () => {
      vi.mocked(userService.getById).mockRejectedValue(new UserNotFoundError());

      await testApiHandler({
        appHandler: { GET },
        params: { id: '1' },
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
        params: { id: '1' },
        test: async ({ fetch }) => {
          const response = await fetch();
          expect(response.status).toBe(500);
          const data = await response.json();
          expect(data.error).toBe('Failed to fetch user');
        },
      });

      consoleErrorSpy.mockRestore();
    });

    describe('authorization', () => {
      test('returns 401 without session', async () => {
        mockAuth.mockResolvedValue(null);

        await testApiHandler({
          appHandler: { GET },
          params: { id: '1' },
          test: async ({ fetch }) => {
            const response = await fetch();
            expect(response.status).toBe(401);
            expect(userService.getById).not.toHaveBeenCalled();
          },
        });
      });

      test('returns 403 for non-admin session', async () => {
        mockAuth.mockResolvedValue({
          user: {
            id: '1',
            name: 'John Doe',
            email: 'john@example.com',
            role: 'USER',
          },
        });

        await testApiHandler({
          appHandler: { GET },
          params: { id: '1' },
          test: async ({ fetch }) => {
            const response = await fetch();
            expect(response.status).toBe(403);
            expect(userService.getById).not.toHaveBeenCalled();
          },
        });
      });

      test('returns 200 for admin session', async () => {
        mockAuth.mockResolvedValue({
          user: {
            id: '1',
            name: 'John Doe',
            email: 'john@example.com',
            role: 'ADMIN',
          },
        });

        const mockUser: UserSummary = {
          id: '1',
          name: 'John Doe',
          email: 'john@example.com',
          role: 'ADMIN',
          createdAt: new Date(),
          updatedAt: new Date(),
        };

        vi.mocked(userService.getById).mockResolvedValue(mockUser);

        await testApiHandler({
          appHandler: { GET },
          params: { id: '1' },
          test: async ({ fetch }) => {
            const response = await fetch();
            expect(response.status).toBe(200);
          },
        });
      });
    });
  });

  describe('PUT', () => {
    test('updates user successfully and ignores an id in the body', async () => {
      const userChanges = {
        name: 'John Updated',
        email: 'john.updated@example.com',
        role: 'ADMIN',
      };
      const requestBody = { ...userChanges, id: 'another-user' };

      const mockUpdatedUser: UserSummary = {
        id: '1',
        name: 'John Updated',
        email: 'john.updated@example.com',
        role: 'ADMIN',
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      vi.mocked(userService.update).mockResolvedValue(mockUpdatedUser);

      await testApiHandler({
        appHandler: { PUT },
        params: { id: '1' },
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
          expect(data.role).toBe('ADMIN');
          expect(userService.update).toHaveBeenCalledWith('1', userChanges);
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
        params: { id: '1' },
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
        id: '1',
        name: 'John Updated',
        email: 'john.updated@example.com',
        role: 'USER',
      };

      vi.mocked(userService.update).mockRejectedValue(new UserNotFoundError());

      await testApiHandler({
        appHandler: { PUT },
        params: { id: '1' },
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
        id: '1',
        name: 'John Updated',
        email: 'john.updated@example.com',
        role: 'USER',
      };

      vi.mocked(userService.update).mockRejectedValue(
        new Error('Database constraint violation'),
      );

      const consoleErrorSpy = vi
        .spyOn(console, 'error')
        .mockImplementation(() => {});

      await testApiHandler({
        appHandler: { PUT },
        params: { id: '1' },
        test: async ({ fetch }) => {
          const response = await fetch({
            method: 'PUT',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify(requestBody),
          });
          expect(response.status).toBe(500);
          const data = await response.json();
          expect(data.error).toBe('Failed to update user');
        },
      });

      consoleErrorSpy.mockRestore();
    });

    describe('authorization', () => {
      test('returns 401 without session', async () => {
        mockAuth.mockResolvedValue(null);

        const requestBody = {
          name: 'John Updated',
          email: 'john.updated@example.com',
        };

        await testApiHandler({
          appHandler: { PUT },
          params: { id: '1' },
          test: async ({ fetch }) => {
            const response = await fetch({
              method: 'PUT',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify(requestBody),
            });
            expect(response.status).toBe(401);
            expect(userService.update).not.toHaveBeenCalled();
          },
        });
      });

      test('returns 403 for non-admin session', async () => {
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

        await testApiHandler({
          appHandler: { PUT },
          params: { id: '1' },
          test: async ({ fetch }) => {
            const response = await fetch({
              method: 'PUT',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify(requestBody),
            });
            expect(response.status).toBe(403);
            expect(userService.update).not.toHaveBeenCalled();
          },
        });
      });

      test('returns 200 for admin session', async () => {
        mockAuth.mockResolvedValue({
          user: {
            id: '1',
            name: 'John Doe',
            email: 'john@example.com',
            role: 'ADMIN',
          },
        });

        const requestBody = {
          id: '1',
          name: 'John Updated',
          email: 'john.updated@example.com',
          role: 'ADMIN',
        };

        const mockUpdatedUser: UserSummary = {
          id: '1',
          name: 'John Updated',
          email: 'john.updated@example.com',
          role: 'ADMIN',
          createdAt: new Date(),
          updatedAt: new Date(),
        };

        vi.mocked(userService.update).mockResolvedValue(mockUpdatedUser);

        await testApiHandler({
          appHandler: { PUT },
          params: { id: '1' },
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

  describe('DELETE', () => {
    test('deletes user successfully', async () => {
      const mockDeletedUser: UserSummary = {
        id: '1',
        name: 'John Doe',
        email: 'john@example.com',
        role: 'USER',
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      vi.mocked(userService.delete).mockResolvedValue(mockDeletedUser);

      await testApiHandler({
        appHandler: { DELETE },
        params: { id: '1' },
        test: async ({ fetch }) => {
          const response = await fetch({
            method: 'DELETE',
          });
          expect(response.status).toBe(200);
          const data = await response.json();
          expect(data.id).toBe('1');
          expect(data.name).toBe('John Doe');
          expect(userService.delete).toHaveBeenCalledWith('1');
        },
      });
    });

    test('returns 404 when user not found', async () => {
      vi.mocked(userService.delete).mockRejectedValue(new UserNotFoundError());

      await testApiHandler({
        appHandler: { DELETE },
        params: { id: '1' },
        test: async ({ fetch }) => {
          const response = await fetch({
            method: 'DELETE',
          });
          expect(response.status).toBe(404);
          const data = await response.json();
          expect(data.error).toBe('User not found');
          expect(data.errorCode).toBe('UserNotFoundError');
        },
      });
    });

    test('returns 500 on service error', async () => {
      vi.mocked(userService.delete).mockRejectedValue(
        new Error('Database constraint violation'),
      );

      const consoleErrorSpy = vi
        .spyOn(console, 'error')
        .mockImplementation(() => {});

      await testApiHandler({
        appHandler: { DELETE },
        params: { id: '1' },
        test: async ({ fetch }) => {
          const response = await fetch({
            method: 'DELETE',
          });
          expect(response.status).toBe(500);
          const data = await response.json();
          expect(data.error).toBe('Failed to delete user');
        },
      });

      consoleErrorSpy.mockRestore();
    });

    describe('authorization', () => {
      test('returns 401 without session', async () => {
        mockAuth.mockResolvedValue(null);

        await testApiHandler({
          appHandler: { DELETE },
          params: { id: '1' },
          test: async ({ fetch }) => {
            const response = await fetch({
              method: 'DELETE',
            });
            expect(response.status).toBe(401);
            expect(userService.delete).not.toHaveBeenCalled();
          },
        });
      });

      test('returns 403 for non-admin session', async () => {
        mockAuth.mockResolvedValue({
          user: {
            id: '1',
            name: 'John Doe',
            email: 'john@example.com',
            role: 'USER',
          },
        });

        await testApiHandler({
          appHandler: { DELETE },
          params: { id: '1' },
          test: async ({ fetch }) => {
            const response = await fetch({
              method: 'DELETE',
            });
            expect(response.status).toBe(403);
            expect(userService.delete).not.toHaveBeenCalled();
          },
        });
      });

      test('returns 200 for admin session', async () => {
        mockAuth.mockResolvedValue({
          user: {
            id: '1',
            name: 'John Doe',
            email: 'john@example.com',
            role: 'ADMIN',
          },
        });

        const mockDeletedUser: UserSummary = {
          id: '1',
          name: 'John Doe',
          email: 'john@example.com',
          role: 'ADMIN',
          createdAt: new Date(),
          updatedAt: new Date(),
        };

        vi.mocked(userService.delete).mockResolvedValue(mockDeletedUser);

        await testApiHandler({
          appHandler: { DELETE },
          params: { id: '1' },
          test: async ({ fetch }) => {
            const response = await fetch({
              method: 'DELETE',
            });
            expect(response.status).toBe(200);
          },
        });
      });
    });
  });
});
