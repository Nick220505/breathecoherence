import { testApiHandler } from 'next-test-api-route-handler';
import { beforeEach, expect, test, vi } from 'vitest';

import { IncorrectPasswordError } from '@/features/auth/errors';
import { TooManyRequestsError } from '@/features/request-limits/errors';
import {
  StaffAccountDeletionError,
  UserHasOpenOrdersError,
  UserHasUpcomingAppointmentsError,
} from '@/features/users/errors';

import { POST } from './route';

const { mockGetSession, mockConfirmPassword, mockDeleteOwnAccount } =
  vi.hoisted(() => ({
    mockGetSession: vi.fn(),
    mockConfirmPassword: vi.fn(),
    mockDeleteOwnAccount: vi.fn(),
  }));

vi.mock('@/features/auth/service', () => ({
  authService: {
    getSession: mockGetSession,
    confirmPassword: mockConfirmPassword,
  },
}));
vi.mock('@/features/users/service', () => ({
  userService: { deleteOwnAccount: mockDeleteOwnAccount },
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
  vi.resetAllMocks();
  mockGetSession.mockResolvedValue({ user: { id: 'user-1', role: 'USER' } });
});

test('deletes the account of the person who is signed in', async () => {
  const { status } = await send({ password: 'my-password' });

  expect(status).toBe(204);
  expect(mockConfirmPassword).toHaveBeenCalledWith({ password: 'my-password' });
  expect(mockDeleteOwnAccount).toHaveBeenCalledWith('user-1');
});

test('deletes nothing without a session or a password', async () => {
  expect((await send({})).status).toBe(400);
  mockGetSession.mockResolvedValue(null);
  expect((await send({ password: 'my-password' })).status).toBe(401);
  expect(mockDeleteOwnAccount).not.toHaveBeenCalled();
});

test.each([
  [new IncorrectPasswordError(), 400],
  [new TooManyRequestsError(), 429],
])('deletes nothing after %s', async (error, status) => {
  mockConfirmPassword.mockRejectedValue(error);

  const response = await send({ password: 'my-password' });

  expect(response.status).toBe(status);
  expect(await response.json()).toMatchObject({ errorCode: error.name });
  expect(mockDeleteOwnAccount).not.toHaveBeenCalled();
});

test.each([
  [new StaffAccountDeletionError(), 403],
  [new UserHasOpenOrdersError(), 409],
  [new UserHasUpcomingAppointmentsError(), 409],
])('explains %s', async (error, status) => {
  mockDeleteOwnAccount.mockRejectedValue(error);

  const response = await send({ password: 'my-password' });

  expect(response.status).toBe(status);
  expect(await response.json()).toMatchObject({ errorCode: error.name });
});
