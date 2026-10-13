import 'server-only';

import { cache } from 'react';
import { headers } from 'next/headers';

import { auth } from '@/auth';

import type { AuthSession } from './types';

const getRequestSession = cache(async (): Promise<AuthSession | null> => {
  const session = await auth.api.getSession({ headers: await headers() });
  return session;
});

export const authService = {
  async getSession(): Promise<AuthSession | null> {
    const session = await getRequestSession();
    return session;
  },
};
