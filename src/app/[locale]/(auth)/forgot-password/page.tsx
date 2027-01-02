import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { AuthCard } from '../components/auth-card';
import { ForgotPasswordForm } from './components/forgot-password-form';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('ForgotPasswordPage');

  return { title: t('title'), description: t('description') };
}

export default async function ForgotPasswordPage() {
  const t = await getTranslations('ForgotPasswordPage');

  return (
    <AuthCard title={t('title')} description={t('description')}>
      <ForgotPasswordForm />
    </AuthCard>
  );
}
