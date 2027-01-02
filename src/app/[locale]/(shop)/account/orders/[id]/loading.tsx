import { getTranslations } from 'next-intl/server';

import { PageHeader } from '@/components/page-header';
import { Skeleton } from '@/components/ui/skeleton';

export default async function OrderDetailLoading() {
  const t = await getTranslations('OrderDetailLoading');

  return (
    <div className="space-y-8" aria-busy="true">
      <div className="space-y-4">
        <Skeleton className="h-6 w-40" />
        <PageHeader title={t('title')} />
      </div>
      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-12">
        <div className="space-y-5">
          {Array.from({ length: 3 }, (_, index) => (
            <div key={index} className="flex gap-4">
              <Skeleton className="size-20 rounded-xl" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-5 w-40" />
                <Skeleton className="h-4 w-24" />
              </div>
            </div>
          ))}
        </div>
        <Skeleton className="h-72 rounded-2xl" />
      </div>
    </div>
  );
}
