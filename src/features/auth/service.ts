import 'server-only';

import { headers } from 'next/headers';
import { cache } from 'react';
import { getAuthenticatorName } from '@better-auth/passkey';
import { isAPIError } from 'better-auth/api';

import { auth } from '@/auth';
import { requestLimitService } from '@/features/request-limits/service';

import { IncorrectPasswordError } from './errors';
import { isTwoStepSetupPending } from './permissions';
import { authRepository } from './repository';
import type {
  AuthSession,
  ExpiredSessionsRunResult,
  SavedPasskey,
} from './types';
import type { CurrentPassword } from './validators';

const getRequestSession = cache(async (): Promise<AuthSession | null> => {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session || session.user.banned) return null;

  const isSetupPending = isTwoStepSetupPending(session.user);
  return {
    ...session,
    user: {
      ...session.user,
      role: isSetupPending ? 'USER' : session.user.role,
    },
    isTwoStepSetupPending: isSetupPending,
  };
});

const checkPassword = async (password: string) => {
  try {
    await auth.api.verifyPassword({
      headers: await headers(),
      body: { password },
    });
  } catch (error) {
    if (isAPIError(error) && error.body?.code === 'INVALID_PASSWORD')
      throw new IncorrectPasswordError();
    throw error;
  }
};

export const authService = {
  async getSession(): Promise<AuthSession | null> {
    const session = await getRequestSession();
    return session;
  },

  async getPasskeys(): Promise<SavedPasskey[]> {
    const passkeys = await auth.api.listPasskeys({ headers: await headers() });
    return passkeys.map(({ id, createdAt, aaguid }) => ({
      id,
      createdAt,
      name: getAuthenticatorName(aaguid),
    }));
  },

  /** The session counts as new again, as after signing in. */
  async confirmPassword({ password }: CurrentPassword): Promise<void> {
    const session = await getRequestSession();
    if (!session) throw new IncorrectPasswordError();

    await requestLimitService.enforce('sign-in', session.user.id);
    await checkPassword(password);
    await requestLimitService.reset('sign-in', session.user.id);
    await authRepository.confirmSession(session.session.id);
  },

  async deleteExpiredSessions(): Promise<ExpiredSessionsRunResult> {
    const deletedSessions = await authRepository.deleteExpiredSessions();
    return { deletedSessions };
  },
};
