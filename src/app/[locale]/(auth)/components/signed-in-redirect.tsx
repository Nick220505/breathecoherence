import { getLocale } from 'next-intl/server';

import { authService } from '@/features/auth/service';
import { redirect } from '@/i18n/navigation';

export async function SignedInRedirect() {
  const session = await authService.getSession();
  if (!session) return null;

  const locale = await getLocale();
  return redirect({ href: '/', locale });
}
