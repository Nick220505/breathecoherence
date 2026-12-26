import { getLocale } from 'next-intl/server';

import { redirect } from '@/i18n/navigation';

import { ResetPasswordForm } from './reset-password-form';

interface ResetPasswordContentProps {
  searchParams: Promise<{ email?: string | string[] }>;
}

export async function ResetPasswordContent({
  searchParams,
}: Readonly<ResetPasswordContentProps>) {
  const { email } = await searchParams;

  if (typeof email !== 'string' || !email) {
    const locale = await getLocale();
    return redirect({ href: '/forgot-password', locale });
  }

  return <ResetPasswordForm email={email} />;
}
