import type { Metadata } from 'next';
import { Suspense } from 'react';
import { getTranslations, getLocale } from 'next-intl/server';

import { hasPermission } from '@/features/auth/permissions';
import { authService } from '@/features/auth/service';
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

  const t = await getTranslations('DashboardPage');

  return (
    <div className="container mx-auto space-y-8 py-10">
      <div>
        <h1 className="text-3xl font-bold">{t('title')}</h1>
      </div>

      <div className="grid grid-cols-2 gap-6 lg:grid-cols-4">
        <Suspense fallback={<DashboardCardSkeleton />}>
          <ProductsCard />
        </Suspense>

        <Suspense fallback={<DashboardCardSkeleton />}>
          <CategoriesCard />
        </Suspense>

        <Suspense fallback={<DashboardCardSkeleton />}>
          <OrdersCard />
        </Suspense>

        <Suspense fallback={<DashboardCardSkeleton />}>
          <UsersCard />
        </Suspense>

        <Suspense fallback={<DashboardCardSkeleton />}>
          <AppointmentsCard />
        </Suspense>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Suspense fallback={<ChartSkeleton />}>
          <SalesOverviewChart />
        </Suspense>

        <Suspense fallback={<ChartSkeleton />}>
          <OrderStatusChart />
        </Suspense>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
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
