import { passkeyClient } from '@better-auth/passkey/client';
import {
  adminClient,
  emailOTPClient,
  inferAdditionalFields,
  twoFactorClient,
} from 'better-auth/client/plugins';
import { createAuthClient } from 'better-auth/react';

import type { auth } from '@/auth';
import { accessControl, roles } from '@/features/auth/permissions';
import { LOCALE_HEADER } from '@/lib/locale';

export const authClient = createAuthClient({
  fetchOptions: {
    onRequest: ({ headers }) => {
      headers.set(LOCALE_HEADER, document.documentElement.lang);
    },
  },
  plugins: [
    inferAdditionalFields<typeof auth>(),
    emailOTPClient(),
    twoFactorClient(),
    passkeyClient(),
    adminClient({ ac: accessControl, roles }),
  ],
});
