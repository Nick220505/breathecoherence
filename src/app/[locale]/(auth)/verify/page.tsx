import type { Metadata } from 'next';
import { Suspense } from 'react';
import { getLocale, getTranslations } from 'next-intl/server';

import { redirect } from '@/i18n/navigation';

import { VerificationForm } from './components/verification-form';
import { VerificationLoading } from './components/verification-loading';

interface VerifyPageProps {
  searchParams?: Promise<{
    email?: string;
  }>;
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('VerifyPage');

  return { title: t('title') };
}

export default async function VerifyPage(props: Readonly<VerifyPageProps>) {
  const locale = await getLocale();
  const searchParams = await props.searchParams;
  const rawEmail = searchParams?.email;
  const email = rawEmail ? decodeURIComponent(rawEmail) : '';

  if (!email) {
    return redirect({ href: '/register', locale });
  }

  return (
    <div className="from-background via-background/80 to-background min-h-screen bg-linear-to-b">
      <Suspense fallback={<VerificationLoading />}>
        <VerificationForm email={email} />
      </Suspense>
    </div>
  );
}
