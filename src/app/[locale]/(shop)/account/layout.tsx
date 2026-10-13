import { auth } from '@/auth';
import { getLocale } from 'next-intl/server';
import { redirect } from '@/i18n/routing';

interface AccountLayoutProps {
  children: React.ReactNode;
}

export default async function AccountLayout({
  children,
}: Readonly<AccountLayoutProps>) {
  const session = await auth();
  const locale = await getLocale();

  if (!session?.user) {
    return redirect({ href: '/login', locale });
  }

  return <div className="container mx-auto px-4 py-8">{children}</div>;
}
