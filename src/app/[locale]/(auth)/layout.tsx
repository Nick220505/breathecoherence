import type { Metadata } from 'next';
import { Suspense } from 'react';

import { SignedInRedirect } from './components/signed-in-redirect';

export const metadata: Metadata = { robots: { index: false } };

interface AuthLayoutProps {
  children: React.ReactNode;
}

export default function AuthLayout({ children }: Readonly<AuthLayoutProps>) {
  return (
    <>
      <Suspense>
        <SignedInRedirect />
      </Suspense>
      {children}
    </>
  );
}
