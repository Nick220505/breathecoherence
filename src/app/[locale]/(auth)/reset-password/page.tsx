import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';

import { redirect } from '@/i18n/navigation';

import { AuthCard } from '../components/auth-card';
import { ResetPasswordForm } from './components/reset-password-form';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('ResetPasswordPage');

  return { title: t('title'), description: t('description') };
}

export default async function ResetPasswordPage({
  searchParams,
}: PageProps<'/[locale]/reset-password'>) {
  const { email } = await searchParams;

  if (typeof email !== 'string' || !email) {
    const locale = await getLocale();
    return redirect({ href: '/forgot-password', locale });
  }

  const t = await getTranslations('ResetPasswordPage');

  return (
    <AuthCard title={t('title')} description={t('description')}>
      <ResetPasswordForm email={email} />
    </AuthCard>
  );
}
