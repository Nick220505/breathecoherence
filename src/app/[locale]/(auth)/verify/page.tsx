import { getLocale } from 'next-intl/server';
import { Suspense } from 'react';

import { redirect } from '@/i18n/routing';
import { VerificationLoading } from './components/loading';
import { VerificationForm } from './components/verification-form';

export default async function VerifyPage(
  props: Readonly<{
    searchParams?: Promise<{
      email?: string;
    }>;
  }>,
) {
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
