import type { Metadata } from 'next';
import { after } from 'next/server';
import { Suspense } from 'react';
import { getTranslations, getLocale } from 'next-intl/server';

import { PageHeader } from '@/components/page-header';
import { hasPermission } from '@/features/auth/permissions';
import { authService } from '@/features/auth/service';
import { jobService } from '@/features/jobs/service';
import { redirect } from '@/i18n/navigation';

import { AppointmentsCard } from './components/appointments-card';
import { CategoriesCard } from './components/categories-card';
import { ChartSkeleton } from './components/chart-skeleton';
import { DashboardCardSkeleton } from './components/dashboard-card-skeleton';
import { OrderStatusChart } from './components/order-status-chart';
import { OrdersCard } from './components/orders-card';
import { ProductStockChart } from './components/product-stock-chart';
import { ProductsCard } from './components/products-card';
import { RecentActivityChart } from './components/recent-activity-chart';
import { SalesOverviewChart } from './components/sales-overview-chart';
import { UsersCard } from './components/users-card';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('DashboardPage');

  return {
    title: t('title'),
    description: t('metadataDescription'),
  };
}

export default async function DashboardPage() {
  const locale = await getLocale();
  const session = await authService.getSession();

  if (!hasPermission(session?.user.role, { dashboard: ['view'] })) {
    return redirect({ href: '/', locale });
  }

  after(() => jobService.reportMissedJobs());

  const t = await getTranslations('DashboardPage');

  return (
    <div className="space-y-8">
      <PageHeader title={t('title')} />

      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 2xl:grid-cols-6">
        <Suspense
          fallback={
            <>
              <DashboardCardSkeleton />
              <DashboardCardSkeleton />
            </>
          }
        >
          <AppointmentsCard />
        </Suspense>

        <Suspense fallback={<DashboardCardSkeleton />}>
          <OrdersCard />
        </Suspense>

        <Suspense fallback={<DashboardCardSkeleton />}>
          <ProductsCard />
        </Suspense>

        <Suspense fallback={<DashboardCardSkeleton />}>
          <CategoriesCard />
        </Suspense>

        <Suspense fallback={<DashboardCardSkeleton />}>
          <UsersCard />
        </Suspense>
      </div>

      <div className="grid gap-6 xl:grid-cols-[3fr_2fr]">
        <Suspense fallback={<ChartSkeleton />}>
          <SalesOverviewChart />
        </Suspense>

        <Suspense fallback={<ChartSkeleton />}>
          <OrderStatusChart />
        </Suspense>

        <Suspense fallback={<ChartSkeleton />}>
          <ProductStockChart />
        </Suspense>

        <Suspense fallback={<ChartSkeleton />}>
          <RecentActivityChart />
        </Suspense>
      </div>
    </div>
  );
}
