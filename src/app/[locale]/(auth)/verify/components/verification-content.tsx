import { getLocale } from 'next-intl/server';

import { redirect } from '@/i18n/navigation';

import { VerificationForm } from './verification-form';

interface VerificationContentProps {
  searchParams: Promise<{ email?: string | string[] }>;
}

export async function VerificationContent({
  searchParams,
}: Readonly<VerificationContentProps>) {
  const { email } = await searchParams;

  if (typeof email !== 'string' || !email) {
    const locale = await getLocale();
    return redirect({ href: '/register', locale });
  }

  return <VerificationForm email={email} />;
}
