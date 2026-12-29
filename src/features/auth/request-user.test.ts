import { expect, test, vi } from 'vitest';

import {
  requirePermission,
  requireRecentPassword,
  requireUser,
} from './request-user';
import { authService } from './service';

vi.mock('./service', () => ({ authService: { getSession: vi.fn() } }));

const signIn = (role: 'USER' | 'ADMIN') =>
  vi
    .mocked(authService.getSession)
    .mockResolvedValue({ user: { id: 'user-1', role } } as never);

test('returns the person who is signed in', async () => {
  signIn('USER');

  await expect(requireUser()).resolves.toMatchObject({ id: 'user-1' });
});

test('answers 401 without a session', async () => {
  vi.mocked(authService.getSession).mockResolvedValue(null);

  const rejection = { status: 401, message: 'Authentication required' };
  await expect(requireUser()).rejects.toMatchObject(rejection);
  await expect(
    requirePermission({ category: ['manage'] }),
  ).rejects.toMatchObject(rejection);
});

test('answers 403 without the permission', async () => {
  signIn('USER');

  await expect(
    requirePermission({ category: ['manage'] }),
  ).rejects.toMatchObject({ status: 403, message: 'Insufficient permissions' });
  await expect(
    requirePermission({ schedule: ['manage'] }, 'Therapist access required'),
  ).rejects.toMatchObject({
    status: 403,
    message: 'Therapist access required',
  });
});

test('returns the person who has the permission', async () => {
  signIn('ADMIN');

  await expect(
    requirePermission({ category: ['manage'] }),
  ).resolves.toMatchObject({ role: 'ADMIN' });
});

test('asks for the password again after 15 minutes', async () => {
  const openSession = (minutes: number) =>
    vi.mocked(authService.getSession).mockResolvedValue({
      user: { id: 'user-1', role: 'ADMIN' },
      session: { createdAt: new Date(Date.now() - minutes * 60_000) },
    } as never);

  openSession(14);
  await expect(requireRecentPassword()).resolves.toBeUndefined();
  openSession(16);
  await expect(requireRecentPassword()).rejects.toMatchObject({
    name: 'PasswordConfirmationRequiredError',
  });
  vi.mocked(authService.getSession).mockResolvedValue(null);
  await expect(requireRecentPassword()).rejects.toMatchObject({ status: 401 });
});
