import type { Metadata } from 'next';
import { getLocale } from 'next-intl/server';

import { authService } from '@/features/auth/service';
import { redirect } from '@/i18n/navigation';

export const instant = false;

export const metadata: Metadata = { robots: { index: false } };

interface AuthLayoutProps {
  children: React.ReactNode;
}

export default async function AuthLayout({
  children,
}: Readonly<AuthLayoutProps>) {
  const session = await authService.getSession();

  if (session) {
    const locale = await getLocale();
    return redirect({ href: '/', locale });
  }

  return children;
}
