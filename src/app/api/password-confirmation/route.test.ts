import { testApiHandler } from 'next-test-api-route-handler';
import { beforeEach, expect, test, vi } from 'vitest';

import { IncorrectPasswordError } from '@/features/auth/errors';
import { TooManyRequestsError } from '@/features/request-limits/errors';

import { POST } from './route';

const { mockGetSession, mockConfirmPassword } = vi.hoisted(() => ({
  mockGetSession: vi.fn(),
  mockConfirmPassword: vi.fn(),
}));

vi.mock('@/features/auth/service', () => ({
  authService: {
    getSession: mockGetSession,
    confirmPassword: mockConfirmPassword,
  },
}));

const send = async (body: object) => {
  const responses: Response[] = [];
  await testApiHandler({
    appHandler: { POST },
    test: async ({ fetch }) => {
      responses.push(
        await fetch({
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(body),
        }),
      );
    },
  });
  return responses[0];
};

beforeEach(() => {
  vi.clearAllMocks();
  mockGetSession.mockResolvedValue({ user: { id: 'admin-1', role: 'ADMIN' } });
});

test('confirms the password', async () => {
  const { status } = await send({ password: 'my-password' });

  expect(status).toBe(204);
  expect(mockConfirmPassword).toHaveBeenCalledWith({ password: 'my-password' });
});

test('needs a session and a password', async () => {
  expect((await send({ password: '' })).status).toBe(400);
  mockGetSession.mockResolvedValue(null);
  expect((await send({ password: 'my-password' })).status).toBe(401);
  expect(mockConfirmPassword).not.toHaveBeenCalled();
});

test.each([
  [new IncorrectPasswordError(), 400],
  [new TooManyRequestsError(), 429],
])('answers %s with its own status', async (error, expectedStatus) => {
  mockConfirmPassword.mockRejectedValueOnce(error);

  const response = await send({ password: 'my-password' });

  expect(response.status).toBe(expectedStatus);
  expect(await response.json()).toMatchObject({ errorCode: error.name });
});
