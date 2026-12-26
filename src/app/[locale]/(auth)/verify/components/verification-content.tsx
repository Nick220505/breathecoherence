import { getLocale } from 'next-intl/server';

import { redirect } from '@/i18n/navigation';

import { VerificationForm } from './verification-form';

interface VerificationContentProps {
  searchParams?: Promise<{
    email?: string;
  }>;
}

export async function VerificationContent(
  props: Readonly<VerificationContentProps>,
) {
  const locale = await getLocale();
  const searchParams = await props.searchParams;
  const rawEmail = searchParams?.email;
  const email = rawEmail ? decodeURIComponent(rawEmail) : '';

  if (!email) {
    return redirect({ href: '/register', locale });
  }

  return <VerificationForm email={email} />;
}
