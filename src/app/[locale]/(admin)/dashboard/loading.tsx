import { getTranslations } from 'next-intl/server';

import { PageHeader } from '@/components/page-header';

import { ChartSkeleton } from './components/chart-skeleton';
import { DashboardCardSkeleton } from './components/dashboard-card-skeleton';

export default async function DashboardLoading() {
  const t = await getTranslations('DashboardLoading');

  return (
    <div className="space-y-8">
      <PageHeader title={t('title')} />

      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 2xl:grid-cols-6">
        {Array.from({ length: 6 }, (_, index) => (
          <DashboardCardSkeleton key={index} />
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-[3fr_2fr]">
        {Array.from({ length: 4 }, (_, index) => (
          <ChartSkeleton key={index} />
        ))}
      </div>
    </div>
  );
}
