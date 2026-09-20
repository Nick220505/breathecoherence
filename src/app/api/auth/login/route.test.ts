import { beforeEach, describe, expect, test, vi } from 'vitest';
import { testApiHandler } from 'next-test-api-route-handler';

import { POST } from './route';
import { authService } from '@/features/auth/service';

vi.mock('server-only', () => ({}));
vi.mock('@/features/auth/service');

describe('Auth Login API Route', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('returns the authenticated user when credentials are valid', async () => {
    vi.mocked(authService.login).mockResolvedValue({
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
            email: 'john@example.com',
            password: 'password123',
          }),
        });

        expect(response.status).toBe(200);
        const data = await response.json();
        expect(data).toEqual({
          id: '1',
          name: 'John Doe',
          email: 'john@example.com',
          role: 'USER',
        });
        expect(authService.login).toHaveBeenCalledWith({
          email: 'john@example.com',
          password: 'password123',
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
          body: JSON.stringify({ email: 'invalid-email' }),
        });

        expect(response.status).toBe(400);
        const data = await response.json();
        expect(data.error).toBe('Validation failed');
        expect(data.details).toBeDefined();
        expect(authService.login).not.toHaveBeenCalled();
      },
    });
  });

  test('returns 401 when credentials are invalid', async () => {
    const { InvalidCredentialsError } = await import('@/features/auth/errors');
    vi.mocked(authService.login).mockRejectedValue(
      new InvalidCredentialsError(),
    );

    await testApiHandler({
      appHandler: { POST },
      test: async ({ fetch }) => {
        const response = await fetch({
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            email: 'john@example.com',
            password: 'wrong-password',
          }),
        });

        expect(response.status).toBe(401);
        const data = await response.json();
        expect(data.error).toBe('Invalid email or password');
      },
    });
  });
});
