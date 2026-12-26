import { getTranslations } from 'next-intl/server';

import { Skeleton } from '@/components/ui/skeleton';

export default async function ProductLoading() {
  const t = await getTranslations('ProductLoading');

  return (
    <div
      role="status"
      aria-label={t('loading')}
      className="page-container space-y-8 pt-6 pb-16 sm:pt-8 sm:pb-24"
    >
      <Skeleton className="h-5 w-64" />
      <div className="grid gap-8 lg:grid-cols-[1.1fr_1fr] lg:gap-14">
        <Skeleton className="aspect-square w-full rounded-3xl" />
        <div className="space-y-6 lg:py-4">
          <Skeleton className="h-12 w-3/4" />
          <Skeleton className="h-7 w-32" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-12 w-full rounded-full" />
        </div>
      </div>
    </div>
  );
}
