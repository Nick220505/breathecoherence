import type { Metadata } from 'next';
import { Suspense } from 'react';
import { getTranslations } from 'next-intl/server';

import { VerificationContent } from './components/verification-content';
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

export default function VerifyPage({
  searchParams,
}: Readonly<VerifyPageProps>) {
  return (
    <div className="from-background via-background/80 to-background min-h-screen bg-linear-to-b">
      <Suspense fallback={<VerificationLoading />}>
        <VerificationContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
