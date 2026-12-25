import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { AuthCard } from '../components/auth-card';
import { RegisterForm } from './components/register-form';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('RegisterPage');

  return { title: t('title'), description: t('description') };
}

export default async function RegisterPage() {
  const t = await getTranslations('RegisterPage');

  return (
    <AuthCard title={t('title')} description={t('description')}>
      <RegisterForm />
    </AuthCard>
  );
}
