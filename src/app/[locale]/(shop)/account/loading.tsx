import { UserRound } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

import { Skeleton } from '@/components/ui/skeleton';

export default async function AccountLoading() {
  const t = await getTranslations('AccountLoading');

  return (
    <div className="mx-auto max-w-5xl space-y-8 py-8">
      <header className="from-primary/10 via-background overflow-hidden rounded-2xl border bg-linear-to-br to-violet-500/10 p-6 shadow-sm sm:p-8">
        <div className="flex items-start gap-4">
          <div className="bg-primary/10 text-brand flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl">
            <UserRound className="h-6 w-6" />
          </div>
          <div className="space-y-1">
            <Skeleton className="h-5 w-40" />
            <h1 className="text-3xl font-bold tracking-tight">{t('title')}</h1>
            <p className="text-muted-foreground max-w-2xl">
              {t('description')}
            </p>
          </div>
        </div>
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="h-16.5 rounded-xl" />
          ))}
        </div>
      </header>

      <Skeleton className="h-60 w-full rounded-xl" />
      <div className="grid gap-6 lg:grid-cols-2">
        <Skeleton className="h-64 rounded-xl" />
        <Skeleton className="h-64 rounded-xl" />
      </div>
      <Skeleton className="h-96 w-full rounded-xl" />
    </div>
  );
}
