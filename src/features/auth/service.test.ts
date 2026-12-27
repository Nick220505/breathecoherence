import { beforeEach, describe, expect, test, vi } from 'vitest';

import { auth } from '@/auth';

const { mockDeleteExpiredSessions } = vi.hoisted(() => ({
  mockDeleteExpiredSessions: vi.fn(),
}));

vi.mock('server-only', () => ({}));
vi.mock('./repository', () => ({
  authRepository: { deleteExpiredSessions: mockDeleteExpiredSessions },
}));
vi.mock('next/headers', () => ({ headers: vi.fn() }));
vi.mock('@/auth', () => ({ auth: { api: { getSession: vi.fn() } } }));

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

test('authService.deleteExpiredSessions answers how many it deleted', async () => {
  mockDeleteExpiredSessions.mockResolvedValue(3);
  const { authService } = await import('./service');

  expect(await authService.deleteExpiredSessions()).toEqual({
    deletedSessions: 3,
  });
});
