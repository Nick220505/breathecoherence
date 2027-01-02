import type { Metadata } from 'next';
import { Suspense } from 'react';

import { Skeleton } from '@/components/ui/skeleton';

import { AccountNavigation } from './components/account-navigation';
import { SignedInOnly } from './components/signed-in-only';

export const metadata: Metadata = { robots: { index: false } };

interface AccountLayoutProps {
  children: React.ReactNode;
}

export default function AccountLayout({
  children,
}: Readonly<AccountLayoutProps>) {
  return (
    <div className="page-container space-y-10 pt-8 pb-16 sm:pt-12 sm:pb-24">
      <Suspense fallback={<Skeleton className="h-96 w-full rounded-2xl" />}>
        <SignedInOnly>
          <AccountNavigation />
          {children}
        </SignedInOnly>
      </Suspense>
    </div>
  );
}
