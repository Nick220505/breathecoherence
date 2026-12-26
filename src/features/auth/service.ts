import 'server-only';

import { headers } from 'next/headers';
import { cache } from 'react';

import { auth } from '@/auth';

import { isTwoStepSetupPending } from './permissions';
import { authRepository } from './repository';
import type { AuthSession, ExpiredSessionsRunResult } from './types';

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

export const authService = {
  async getSession(): Promise<AuthSession | null> {
    const session = await getRequestSession();
    return session;
  },

  async deleteExpiredSessions(): Promise<ExpiredSessionsRunResult> {
    const deletedSessions = await authRepository.deleteExpiredSessions();
    return { deletedSessions };
  },
};
