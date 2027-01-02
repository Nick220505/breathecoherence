import { getTranslations } from 'next-intl/server';

import { PageHeader } from '@/components/page-header';
import { Skeleton } from '@/components/ui/skeleton';

export default async function AccountLoading() {
  const t = await getTranslations('AccountLoading');

  return (
    <div className="space-y-10" aria-busy="true">
      <div>
        <PageHeader title={t('title')} />
        <Skeleton className="mt-2 h-6 w-48" />
      </div>
      {Array.from({ length: 3 }, (_, index) => (
        <div
          key={index}
          className="grid gap-x-12 gap-y-6 border-b pb-10 lg:grid-cols-[18rem_minmax(0,1fr)]"
        >
          <Skeleton className="h-7 w-40" />
          <Skeleton className="h-32 max-w-xl rounded-2xl" />
        </div>
      ))}
    </div>
  );
}
