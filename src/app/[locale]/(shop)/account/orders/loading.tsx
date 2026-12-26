import { getTranslations } from 'next-intl/server';

import { PageHeader } from '@/components/page-header';
import { Skeleton } from '@/components/ui/skeleton';

export default async function OrderHistoryLoading() {
  const t = await getTranslations('OrderHistoryLoading');

  return (
    <div className="space-y-8" aria-busy="true">
      <PageHeader title={t('title')} description={t('subtitle')} />
      <div className="space-y-3">
        {Array.from({ length: 4 }, (_, index) => (
          <Skeleton key={index} className="h-24 rounded-2xl" />
        ))}
      </div>
    </div>
  );
}
