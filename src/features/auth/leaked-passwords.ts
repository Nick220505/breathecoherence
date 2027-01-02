import 'server-only';

import { isPasswordCompromised } from 'better-auth/plugins';

import { reportError } from '@/lib/error-alerts';

const CHECK_TIMEOUT_MILLISECONDS = 3_000;

/**
 * Whether the password appears in a public leak. The service receives only
 * the first characters of its hash. When the service does not answer, the
 * password is accepted, so an outage never stops a registration.
 */
export async function isLeakedPassword(password: string): Promise<boolean> {
  let timeoutId: NodeJS.Timeout | undefined;
  const timeout = new Promise<boolean>((resolve) => {
    timeoutId = setTimeout(() => resolve(false), CHECK_TIMEOUT_MILLISECONDS);
  });
  const check = isPasswordCompromised(password).catch((error: unknown) => {
    reportError('Failed to look for leaked passwords:', error);
    return false;
  });

  const isLeaked = await Promise.race([check, timeout]);
  clearTimeout(timeoutId);
  return isLeaked;
}
