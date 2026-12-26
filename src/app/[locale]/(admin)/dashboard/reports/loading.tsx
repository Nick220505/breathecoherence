import { getTranslations } from 'next-intl/server';

import { Skeleton } from '@/components/ui/skeleton';

import { ChartSkeleton } from '../components/chart-skeleton';

export default async function ReportsLoading() {
  const t = await getTranslations('ReportsLoading');

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">{t('title')}</h1>
      <ChartSkeleton />

      <h2 className="text-2xl font-bold">{t('incomeAndTax')}</h2>
      <Skeleton className="h-15 w-full max-w-xl" />
      <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <Skeleton key={index} className="h-44 rounded-xl" />
        ))}
      </div>
      <ChartSkeleton />
    </div>
  );
}
