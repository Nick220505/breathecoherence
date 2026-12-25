import { NextRequest } from 'next/server';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { authService } from '@/features/auth/service';
import { userService } from '@/features/users/service';

import { PUT } from './route';

vi.mock('@/features/auth/service', () => ({
  authService: { getSession: vi.fn() },
}));
vi.mock('@/features/users/service', () => ({
  userService: { updateLocale: vi.fn() },
}));
vi.mock('@/lib/error-alerts', () => ({ reportError: vi.fn() }));

const signIn = () =>
  vi
    .mocked(authService.getSession)
    .mockResolvedValue({ user: { id: 'user-1', role: 'USER' } } as never);

const send = (body: object) =>
  PUT(
    new NextRequest('http://localhost/api/account/locale', {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  );

describe('PUT /api/account/locale', () => {
  afterEach(() => vi.resetAllMocks());

  test('saves the language of the signed-in person', async () => {
    signIn();

    const response = await send({ locale: 'es', userId: 'user-2' });

    expect(response.status).toBe(204);
    expect(userService.updateLocale).toHaveBeenCalledWith('user-1', 'es');
  });

  test('asks visitors to sign in', async () => {
    vi.mocked(authService.getSession).mockResolvedValue(null);

    const response = await send({ locale: 'es' });

    expect(response.status).toBe(401);
    expect(userService.updateLocale).not.toHaveBeenCalled();
  });

  test('rejects a language the site does not have', async () => {
    signIn();

    const response = await send({ locale: 'fr' });

    expect(response.status).toBe(400);
    expect(userService.updateLocale).not.toHaveBeenCalled();
  });

  test('answers 500 when it cannot be saved', async () => {
    signIn();
    vi.mocked(userService.updateLocale).mockRejectedValue(new Error('down'));

    const response = await send({ locale: 'en' });

    expect(response.status).toBe(500);
  });
});
