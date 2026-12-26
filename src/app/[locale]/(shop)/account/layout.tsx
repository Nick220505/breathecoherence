import type { Metadata } from 'next';
import { Suspense } from 'react';

import { Skeleton } from '@/components/ui/skeleton';

import { SignedInOnly } from './components/signed-in-only';

export const metadata: Metadata = { robots: { index: false } };

interface AccountLayoutProps {
  children: React.ReactNode;
}

export default function AccountLayout({
  children,
}: Readonly<AccountLayoutProps>) {
  return (
    <div className="container mx-auto px-4 py-8">
      <Suspense fallback={<Skeleton className="my-8 h-96 w-full" />}>
        <SignedInOnly>{children}</SignedInOnly>
      </Suspense>
    </div>
  );
}
