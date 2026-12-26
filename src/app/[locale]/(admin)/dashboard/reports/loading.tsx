import { getTranslations } from 'next-intl/server';

import { PageHeader } from '@/components/page-header';
import { Skeleton } from '@/components/ui/skeleton';

import { ChartSkeleton } from '../components/chart-skeleton';

export default async function ReportsLoading() {
  const t = await getTranslations('ReportsLoading');

  return (
    <div className="space-y-8">
      <PageHeader title={t('title')} />
      <ChartSkeleton />

      <h2 className="pt-4 text-2xl font-medium">{t('incomeAndTax')}</h2>
      <Skeleton className="h-15 w-full max-w-xl" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <Skeleton key={index} className="h-40 rounded-2xl" />
        ))}
      </div>
      <ChartSkeleton />
    </div>
  );
}
