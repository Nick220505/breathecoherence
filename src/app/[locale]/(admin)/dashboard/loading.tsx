import { getTranslations } from 'next-intl/server';

import { ChartSkeleton } from './components/chart-skeleton';
import { DashboardCardSkeleton } from './components/dashboard-card-skeleton';

export default async function DashboardLoading() {
  const t = await getTranslations('DashboardLoading');

  return (
    <div className="container mx-auto space-y-8 py-10">
      <h1 className="text-3xl font-bold">{t('title')}</h1>

      <div className="grid grid-cols-2 gap-6 lg:grid-cols-4">
        {Array.from({ length: 5 }, (_, index) => (
          <DashboardCardSkeleton key={index} />
        ))}
      </div>

      <div className="grid grid-cols-1 gap-x-6 gap-y-8 lg:grid-cols-2">
        {Array.from({ length: 4 }, (_, index) => (
          <ChartSkeleton key={index} />
        ))}
      </div>
    </div>
  );
}
