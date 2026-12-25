import { expect, test as setup } from '@playwright/test';
import { eq } from 'drizzle-orm';

import { twoFactors, users } from '@/features/auth/schema';

import { SITE_URL } from '../services/settings';
import { getAddressHeaders } from '../support/address';
import { getAuthenticatorCode } from '../support/authenticator';
import { db } from '../support/database';
import { getSessionFile, PASSWORD, staff } from '../support/users';

/** The store only accepts a signed in request that comes from its own pages. */
setup.use({
  extraHTTPHeaders: { ...getAddressHeaders(), Origin: SITE_URL },
});

setup('the employee signs in', async ({ request }) => {
  const response = await request.post('/api/auth/sign-in/email', {
    data: { email: staff.employee.email, password: PASSWORD },
  });
  await expect(response).toBeOK();
  await request.storageState({ path: getSessionFile('employee') });
});

setup('the administrator signs in with two steps', async ({ request }) => {
  await db.delete(twoFactors).where(eq(twoFactors.userId, staff.admin.id));
  await db
    .update(users)
    .set({ twoFactorEnabled: false })
    .where(eq(users.id, staff.admin.id));

  const signIn = await request.post('/api/auth/sign-in/email', {
    data: { email: staff.admin.email, password: PASSWORD },
  });
  await expect(signIn).toBeOK();

  const activation = await request.post('/api/auth/two-factor/enable', {
    data: { password: PASSWORD },
  });
  await expect(activation).toBeOK();
  const { totpURI } = await activation.json();
  const key = new URL(totpURI).searchParams.get('secret') ?? '';
  const confirmation = await request.post('/api/auth/two-factor/verify-totp', {
    data: { code: getAuthenticatorCode(key) },
  });
  await expect(confirmation).toBeOK();
  await request.storageState({ path: getSessionFile('admin') });
});
