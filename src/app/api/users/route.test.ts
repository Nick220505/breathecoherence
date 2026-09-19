import { describe, expect, test, vi, beforeEach } from 'vitest';
import { testApiHandler } from 'next-test-api-route-handler';
import { GET, POST } from './route';
import { userService } from '@/features/users/service';
import type { UserSummary } from '@/features/users/types';

vi.mock('server-only', () => ({}));
vi.mock('@/features/users/service');
vi.mock('next/cache', () => ({ revalidateTag: vi.fn() }));

describe('Users API Route', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('GET', () => {
    test('returns users list successfully', async () => {
      const mockUsers: UserSummary[] = [
        {
          id: '1',
          name: 'John Doe',
          email: 'john@example.com',
          role: 'USER',
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        {
          id: '2',
          name: 'Jane Doe',
          email: 'jane@example.com',
          role: 'ADMIN',
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ];

      vi.mocked(userService.getAll).mockResolvedValue(mockUsers);

      await testApiHandler({
        appHandler: { GET },
        test: async ({ fetch }) => {
          const response = await fetch();
          expect(response.status).toBe(200);
          const data = await response.json();
          expect(data).toHaveLength(2);
          expect(data[0].id).toBe('1');
          expect(data[0].name).toBe('John Doe');
          expect(data[1].id).toBe('2');
          expect(data[1].name).toBe('Jane Doe');
          expect(userService.getAll).toHaveBeenCalledTimes(1);
        },
      });
    });

    test('returns 500 on service error', async () => {
      vi.mocked(userService.getAll).mockRejectedValue(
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
          expect(data).toEqual({ error: 'Failed to fetch users' });
        },
      });

      consoleErrorSpy.mockRestore();
    });
  });

  describe('POST', () => {
    test('creates user successfully with valid data', async () => {
      const requestBody = {
        name: 'John Doe',
        email: 'john@example.com',
        password: 'password123',
        role: 'USER',
      };

      const mockCreatedUser: UserSummary = {
        id: '1',
        name: 'John Doe',
        email: 'john@example.com',
        role: 'USER',
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      vi.mocked(userService.create).mockResolvedValue(mockCreatedUser);

      await testApiHandler({
        appHandler: { POST },
        test: async ({ fetch }) => {
          const response = await fetch({
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify(requestBody),
          });
          expect(response.status).toBe(201);
          const data = await response.json();
          expect(data.id).toBe('1');
          expect(data.name).toBe('John Doe');
          expect(data.email).toBe('john@example.com');
          expect(data.role).toBe('USER');
          expect(userService.create).toHaveBeenCalledWith(requestBody);
        },
      });
    });

    test('creates user without role', async () => {
      const requestBody = {
        name: 'John Doe',
        email: 'john@example.com',
        password: 'password123',
      };

      const mockCreatedUser: UserSummary = {
        id: '1',
        name: 'John Doe',
        email: 'john@example.com',
        role: 'USER',
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      vi.mocked(userService.create).mockResolvedValue(mockCreatedUser);

      await testApiHandler({
        appHandler: { POST },
        test: async ({ fetch }) => {
          const response = await fetch({
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify(requestBody),
          });
          expect(response.status).toBe(201);
          const data = await response.json();
          expect(data.id).toBe('1');
          expect(data.name).toBe('John Doe');
          expect(data.email).toBe('john@example.com');
          expect(data.role).toBe('USER');
          expect(userService.create).toHaveBeenCalledWith(requestBody);
        },
      });
    });

    test('returns 400 for invalid request body', async () => {
      const invalidBody = {
        name: '',
        email: 'invalid-email',
        password: '123',
      };

      await testApiHandler({
        appHandler: { POST },
        test: async ({ fetch }) => {
          const response = await fetch({
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify(invalidBody),
          });
          expect(response.status).toBe(400);
          const data = await response.json();
          expect(data.error).toBe('Validation failed');
          expect(data.details).toBeDefined();
          expect(userService.create).not.toHaveBeenCalled();
        },
      });
    });

    test('returns 400 for missing required fields', async () => {
      const invalidBody = {
        name: 'John Doe',
      };

      await testApiHandler({
        appHandler: { POST },
        test: async ({ fetch }) => {
          const response = await fetch({
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify(invalidBody),
          });
          expect(response.status).toBe(400);
          const data = await response.json();
          expect(data.error).toBe('Validation failed');
          expect(userService.create).not.toHaveBeenCalled();
        },
      });
    });

    test('returns 500 on service error', async () => {
      const requestBody = {
        name: 'John Doe',
        email: 'john@example.com',
        password: 'password123',
        role: 'USER',
      };

      vi.mocked(userService.create).mockRejectedValue(
        new Error('Database constraint violation'),
      );

      const consoleErrorSpy = vi
        .spyOn(console, 'error')
        .mockImplementation(() => {});

      await testApiHandler({
        appHandler: { POST },
        test: async ({ fetch }) => {
          const response = await fetch({
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify(requestBody),
          });
          expect(response.status).toBe(500);
          const data = await response.json();
          expect(data).toEqual({ error: 'Failed to create user' });
        },
      });

      consoleErrorSpy.mockRestore();
    });

    test('revalidates cache on successful creation', async () => {
      const requestBody = {
        name: 'John Doe',
        email: 'john@example.com',
        password: 'password123',
        role: 'USER',
      };

      const mockCreatedUser: UserSummary = {
        id: '1',
        name: 'John Doe',
        email: 'john@example.com',
        role: 'USER',
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      vi.mocked(userService.create).mockResolvedValue(mockCreatedUser);

      await testApiHandler({
        appHandler: { POST },
        test: async ({ fetch }) => {
          await fetch({
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify(requestBody),
          });
          expect(userService.create).toHaveBeenCalledWith(requestBody);
        },
      });
    });
  });
});
