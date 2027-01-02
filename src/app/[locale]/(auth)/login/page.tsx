import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { AuthCard } from '../components/auth-card';
import { LoginForm } from './components/login-form';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('LoginPage');

  return { title: t('title'), description: t('description') };
}

export default async function LoginPage() {
  const t = await getTranslations('LoginPage');

  return (
    <AuthCard title={t('title')} description={t('description')}>
      <LoginForm />
    </AuthCard>
  );
}
