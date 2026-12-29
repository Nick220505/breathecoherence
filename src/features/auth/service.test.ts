import { APIError } from 'better-auth/api';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { auth } from '@/auth';

const {
  mockConfirmSession,
  mockDeleteExpiredSessions,
  mockEnforce,
  mockListPasskeys,
  mockReset,
  mockVerifyPassword,
} = vi.hoisted(() => ({
  mockConfirmSession: vi.fn(),
  mockDeleteExpiredSessions: vi.fn(),
  mockEnforce: vi.fn(),
  mockListPasskeys: vi.fn(),
  mockReset: vi.fn(),
  mockVerifyPassword: vi.fn(),
}));

vi.mock('server-only', () => ({}));
vi.mock('./repository', () => ({
  authRepository: {
    confirmSession: mockConfirmSession,
    deleteExpiredSessions: mockDeleteExpiredSessions,
  },
}));
vi.mock('@/features/request-limits/service', () => ({
  requestLimitService: { enforce: mockEnforce, reset: mockReset },
}));
vi.mock('next/headers', () => ({ headers: vi.fn() }));
vi.mock('@/auth', () => ({
  auth: {
    api: {
      getSession: vi.fn(),
      verifyPassword: mockVerifyPassword,
      listPasskeys: mockListPasskeys,
    },
  },
}));

const getSessionOf = async (user: object | null) => {
  vi.mocked(auth.api.getSession).mockResolvedValue(
    (user && { user, session: {} }) as never,
  );
  const { authService } = await import('./service');
  const session = await authService.getSession();
  return session;
};

describe('authService.getSession', () => {
  beforeEach(() => {
    vi.resetModules();
  });

  test('answers null to a visitor', async () => {
    expect(await getSessionOf(null)).toBeNull();
  });

  test('answers null to a suspended person whose session is still open', async () => {
    expect(await getSessionOf({ role: 'EMPLOYEE', banned: true })).toBeNull();
  });

  test.each([
    { role: 'ADMIN', twoFactorEnabled: false },
    { role: 'ADMIN', twoFactorEnabled: null },
    { role: 'EMPLOYEE', twoFactorEnabled: false },
    { role: 'THERAPIST', twoFactorEnabled: false },
  ])(
    '$role has the access of a customer when two-step sign-in is $twoFactorEnabled',
    async (user) => {
      const session = await getSessionOf(user);

      expect(session?.user.role).toBe('USER');
      expect(session?.isTwoStepSetupPending).toBe(true);
    },
  );

  test.each([
    { role: 'ADMIN', twoFactorEnabled: true },
    { role: 'EMPLOYEE', twoFactorEnabled: true },
    { role: 'THERAPIST', twoFactorEnabled: true },
    { role: 'USER', twoFactorEnabled: false },
  ])('$role keeps the role', async (user) => {
    const session = await getSessionOf(user);

    expect(session?.user.role).toBe(user.role);
    expect(session?.isTwoStepSetupPending).toBe(false);
  });
});

describe('authService.confirmPassword', () => {
  const confirm = async (user: object | null) => {
    vi.mocked(auth.api.getSession).mockResolvedValue(
      (user && { user, session: { id: 'session-1' } }) as never,
    );
    const { authService } = await import('./service');
    await authService.confirmPassword({ password: 'my-password' });
  };

  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    mockVerifyPassword.mockReset();
  });

  test('renews the session after a correct password', async () => {
    await confirm({ id: 'admin-1', role: 'ADMIN' });

    expect(mockEnforce).toHaveBeenCalledWith('sign-in', 'admin-1');
    expect(mockReset).toHaveBeenCalledWith('sign-in', 'admin-1');
    expect(mockConfirmSession).toHaveBeenCalledWith('session-1');
  });

  test('a wrong password counts and renews nothing', async () => {
    mockVerifyPassword.mockRejectedValue(
      new APIError('BAD_REQUEST', { code: 'INVALID_PASSWORD' }),
    );

    await expect(confirm({ id: 'admin-1' })).rejects.toMatchObject({
      name: 'IncorrectPasswordError',
    });
    expect(mockReset).not.toHaveBeenCalled();
    expect(mockConfirmSession).not.toHaveBeenCalled();
  });

  test('checks nothing over the limit', async () => {
    mockEnforce.mockRejectedValueOnce(new Error('Too many'));

    await expect(confirm({ id: 'admin-1' })).rejects.toThrow('Too many');
    expect(mockVerifyPassword).not.toHaveBeenCalled();
  });

  test('does not call another failure a wrong password', async () => {
    mockVerifyPassword.mockRejectedValue(new Error('Database is down'));

    await expect(confirm({ id: 'admin-1' })).rejects.toThrow(
      'Database is down',
    );
  });

  test('needs a session', async () => {
    await expect(confirm(null)).rejects.toMatchObject({
      name: 'IncorrectPasswordError',
    });
    expect(mockVerifyPassword).not.toHaveBeenCalled();
  });
});

test('authService.getPasskeys names the device and hides the key', async () => {
  const createdAt = new Date('2026-12-28');
  mockListPasskeys.mockResolvedValue([
    {
      id: 'one',
      createdAt,
      aaguid: '08987058-cadc-4b81-b6e1-30de50dcbe96',
      publicKey: 'key',
      credentialID: 'credential',
    },
    { id: 'two', createdAt, aaguid: '00000000-0000-0000-0000-000000000000' },
  ]);
  const { authService } = await import('./service');

  expect(await authService.getPasskeys()).toEqual([
    { id: 'one', createdAt, name: 'Windows Hello' },
    { id: 'two', createdAt, name: undefined },
  ]);
});

test('authService.deleteExpiredSessions answers how many it deleted', async () => {
  mockDeleteExpiredSessions.mockResolvedValue(3);
  const { authService } = await import('./service');

  expect(await authService.deleteExpiredSessions()).toEqual({
    deletedSessions: 3,
  });
});
