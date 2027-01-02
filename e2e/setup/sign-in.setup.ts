import { expect, test as setup } from '@playwright/test';
import { eq } from 'drizzle-orm';

import { twoFactors, users } from '@/features/auth/schema';

import { SITE_URL } from '../services/settings';
import { getAddressHeaders } from '../support/address';
import { db } from '../support/database';
import { turnOnTwoSteps } from '../support/two-step';
import {
  getSessionFile,
  PASSWORD,
  staff,
  type StaffRole,
} from '../support/users';

/** The store only accepts a signed in request that comes from its own pages. */
setup.use({
  extraHTTPHeaders: { ...getAddressHeaders(), Origin: SITE_URL },
});

for (const role of ['employee', 'admin'] satisfies StaffRole[]) {
  setup(`the ${role} signs in with two steps`, async ({ request }) => {
    const { id, email } = staff[role];
    await db.delete(twoFactors).where(eq(twoFactors.userId, id));
    await db
      .update(users)
      .set({ twoFactorEnabled: false })
      .where(eq(users.id, id));

    const response = await request.post('/api/auth/sign-in/email', {
      data: { email, password: PASSWORD },
    });
    await expect(response).toBeOK();
    await turnOnTwoSteps(request);
    await request.storageState({ path: getSessionFile(role) });
  });
}
