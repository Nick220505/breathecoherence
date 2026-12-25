'use client';

import { Lock } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Skeleton } from '@/components/ui/skeleton';

export function CheckoutLoading() {
  const t = useTranslations('CheckoutLoading');

  return (
    <div className="container mx-auto px-4 py-8" aria-busy="true">
      <div className="mx-auto max-w-6xl">
        <div className="mb-8 flex items-center gap-2">
          <Lock className="text-success-foreground h-5 w-5" />
          <h1 className="text-brand-gradient text-3xl font-bold">
            {t('title')}
          </h1>
        </div>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
          <div className="space-y-8 lg:col-span-2">
            <Skeleton className="h-96 w-full rounded-xl" />
            <Skeleton className="h-64 w-full rounded-xl" />
          </div>
          <Skeleton className="h-64 w-full rounded-xl lg:col-span-1" />
        </div>
      </div>
    </div>
  );
}
