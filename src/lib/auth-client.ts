import { createAuthClient } from 'better-auth/react';
import {
  adminClient,
  emailOTPClient,
  inferAdditionalFields,
} from 'better-auth/client/plugins';

import type { auth } from '@/auth';
import { accessControl, roles } from '@/features/auth/permissions';

export const authClient = createAuthClient({
  plugins: [
    inferAdditionalFields<typeof auth>(),
    emailOTPClient(),
    adminClient({ ac: accessControl, roles }),
  ],
});
