import { beforeEach, describe, expect, test, vi } from 'vitest';
import { testApiHandler } from 'next-test-api-route-handler';

import { POST } from './route';
import { authService } from '@/features/auth/service';

vi.mock('server-only', () => ({}));
vi.mock('@/features/auth/service');

describe('Auth Verify API Route', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('returns the verified user when the code is valid', async () => {
    vi.mocked(authService.verify).mockResolvedValue({
      id: '1',
      name: 'John Doe',
      email: 'john@example.com',
      role: 'USER',
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    await testApiHandler({
      appHandler: { POST },
      test: async ({ fetch }) => {
        const response = await fetch({
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            email: 'john@example.com',
            code: '123456',
          }),
        });

        expect(response.status).toBe(200);
        const data = await response.json();
        expect(data.id).toBe('1');
        expect(data.email).toBe('john@example.com');
        expect(authService.verify).toHaveBeenCalledWith({
          email: 'john@example.com',
          code: '123456',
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
            email: 'john@example.com',
            code: '12',
          }),
        });

        expect(response.status).toBe(400);
        const data = await response.json();
        expect(data.error).toBe('Validation failed');
        expect(data.details).toBeDefined();
        expect(authService.verify).not.toHaveBeenCalled();
      },
    });
  });

  test('returns 400 when the verification code is invalid', async () => {
    const { InvalidVerificationError } = await import('@/features/auth/errors');
    vi.mocked(authService.verify).mockRejectedValue(
      new InvalidVerificationError(),
    );

    await testApiHandler({
      appHandler: { POST },
      test: async ({ fetch }) => {
        const response = await fetch({
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            email: 'john@example.com',
            code: '999999',
          }),
        });

        expect(response.status).toBe(400);
        const data = await response.json();
        expect(data.error).toBe('Invalid or expired verification code');
      },
    });
  });
});
