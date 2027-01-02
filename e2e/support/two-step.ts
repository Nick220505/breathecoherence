import { type APIRequestContext, expect } from '@playwright/test';

import { SITE_URL } from '../services/settings';
import { getAuthenticatorCode } from './authenticator';
import { PASSWORD } from './users';

/** Answers the key of the authenticator app. */
export async function turnOnTwoSteps(
  request: APIRequestContext,
): Promise<string> {
  const headers = { Origin: SITE_URL };
  const activation = await request.post('/api/auth/two-factor/enable', {
    headers,
    data: { password: PASSWORD },
  });
  await expect(activation).toBeOK();
  const { totpURI }: { totpURI: string } = await activation.json();
  const key = new URL(totpURI).searchParams.get('secret') ?? '';

  const confirmation = await request.post('/api/auth/two-factor/verify-totp', {
    headers,
    data: { code: getAuthenticatorCode(key) },
  });
  await expect(confirmation).toBeOK();
  return key;
}
