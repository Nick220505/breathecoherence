import { getLocale } from 'next-intl/server';

import { authService } from '@/features/auth/service';
import { redirect } from '@/i18n/navigation';

interface SignedInOnlyProps {
  children: React.ReactNode;
}

export async function SignedInOnly({ children }: Readonly<SignedInOnlyProps>) {
  const session = await authService.getSession();

  if (!session?.user) {
    const locale = await getLocale();
    return redirect({ href: '/login', locale });
  }

  return children;
}
