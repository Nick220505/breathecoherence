import { beforeEach, describe, expect, test, vi } from 'vitest';
import { testApiHandler } from 'next-test-api-route-handler';

import { POST } from './route';
import { authService } from '@/features/auth/service';

vi.mock('server-only', () => ({}));
vi.mock('@/features/auth/service');

describe('Auth Register API Route', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('creates a user successfully with valid data', async () => {
    vi.mocked(authService.register).mockResolvedValue({
      id: '1',
      name: 'John Doe',
      email: 'john@example.com',
      role: 'USER',
    });

    await testApiHandler({
      appHandler: { POST },
      test: async ({ fetch }) => {
        const response = await fetch({
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            name: 'John Doe',
            email: 'john@example.com',
            password: 'password123',
            confirmPassword: 'password123',
          }),
        });

        expect(response.status).toBe(201);
        const data = await response.json();
        expect(data).toEqual({
          id: '1',
          name: 'John Doe',
          email: 'john@example.com',
          role: 'USER',
        });
        expect(authService.register).toHaveBeenCalledWith({
          name: 'John Doe',
          email: 'john@example.com',
          password: 'password123',
          confirmPassword: 'password123',
        });
      },
    });
  });

  test('returns 400 for invalid request body', async () => {
    await testApiHandler({
      appHandler: { POST },
      test: async ({ fetch }) => {
        const response = await fetch({
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            name: 'John Doe',
            email: 'invalid-email',
            password: '123',
            confirmPassword: '123',
          }),
        });

        expect(response.status).toBe(400);
        const data = await response.json();
        expect(data.error).toBe('Validation failed');
        expect(data.details).toBeDefined();
        expect(authService.register).not.toHaveBeenCalled();
      },
    });
  });

  test('returns 409 when user already exists', async () => {
    const { UserExistsError } = await import('@/features/auth/errors');
    vi.mocked(authService.register).mockRejectedValue(new UserExistsError());

    await testApiHandler({
      appHandler: { POST },
      test: async ({ fetch }) => {
        const response = await fetch({
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            name: 'John Doe',
            email: 'john@example.com',
            password: 'password123',
            confirmPassword: 'password123',
          }),
        });

        expect(response.status).toBe(409);
        const data = await response.json();
        expect(data.error).toBe('User already exists');
      },
    });
  });
});
