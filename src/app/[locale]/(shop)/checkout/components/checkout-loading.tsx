'use client';

import { useTranslations } from 'next-intl';

import { PageHeader } from '@/components/page-header';
import { Skeleton } from '@/components/ui/skeleton';

export function CheckoutLoading() {
  const t = useTranslations('CheckoutLoading');

  return (
    <div
      className="page-container space-y-8 pt-8 pb-16 sm:pt-12 sm:pb-24"
      aria-busy="true"
    >
      <PageHeader title={t('title')} />
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_24rem] lg:gap-12">
        <div className="space-y-10">
          <Skeleton className="h-96 w-full rounded-2xl" />
          <Skeleton className="h-64 w-full rounded-2xl" />
        </div>
        <Skeleton className="h-64 w-full rounded-2xl max-lg:hidden" />
      </div>
    </div>
  );
}
