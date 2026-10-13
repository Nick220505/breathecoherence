import { getLocale } from 'next-intl/server';

import { authService } from '@/features/auth/service';
import { redirect } from '@/i18n/routing';

export default async function AccountLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await authService.getSession();
  const locale = await getLocale();

  if (!session?.user) {
    return redirect({ href: '/login', locale });
  }

  return <div className="container mx-auto px-4 py-8">{children}</div>;
}
