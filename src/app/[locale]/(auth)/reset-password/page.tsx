import type { Metadata } from 'next';
import { Suspense } from 'react';
import { getTranslations } from 'next-intl/server';

import { Spinner } from '@/components/ui/spinner';

import { AuthCard } from '../components/auth-card';
import { ResetPasswordContent } from './components/reset-password-content';

interface ResetPasswordPageProps {
  searchParams: Promise<{ email?: string }>;
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('ResetPasswordPage');

  return { title: t('title'), description: t('description') };
}

export default async function ResetPasswordPage({
  searchParams,
}: Readonly<ResetPasswordPageProps>) {
  const t = await getTranslations('ResetPasswordPage');

  return (
    <AuthCard title={t('title')} description={t('description')}>
      <Suspense
        fallback={
          <Spinner
            role="status"
            aria-label={t('loading')}
            className="text-brand mx-auto my-24 size-12"
          />
        }
      >
        <ResetPasswordContent searchParams={searchParams} />
      </Suspense>
    </AuthCard>
  );
}
