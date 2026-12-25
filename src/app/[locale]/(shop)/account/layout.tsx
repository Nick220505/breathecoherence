import type { Metadata } from 'next';
import { getLocale } from 'next-intl/server';

import { authService } from '@/features/auth/service';
import { redirect } from '@/i18n/navigation';

export const instant = false;

export const metadata: Metadata = { robots: { index: false } };

interface AccountLayoutProps {
  children: React.ReactNode;
}

export default async function AccountLayout({
  children,
}: Readonly<AccountLayoutProps>) {
  const session = await authService.getSession();
  const locale = await getLocale();

  if (!session?.user) {
    return redirect({ href: '/login', locale });
  }

  return <div className="container mx-auto px-4 py-8">{children}</div>;
}
