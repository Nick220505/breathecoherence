import type { Metadata } from 'next';
import { Suspense } from 'react';

import { DashboardFrame } from './components/dashboard-frame';
import { DashboardFrameLoading } from './components/dashboard-frame-loading';

export const metadata: Metadata = { robots: { index: false } };

interface DashboardLayoutProps {
  children: React.ReactNode;
}

export default function DashboardLayout({
  children,
}: Readonly<DashboardLayoutProps>) {
  return (
    <Suspense fallback={<DashboardFrameLoading />}>
      <DashboardFrame>{children}</DashboardFrame>
    </Suspense>
  );
}
