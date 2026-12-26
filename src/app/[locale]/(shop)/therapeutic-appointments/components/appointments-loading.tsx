import { getTranslations } from 'next-intl/server';

import { Skeleton } from '@/components/ui/skeleton';

export async function AppointmentsLoading() {
  const t = await getTranslations('AppointmentsLoading');

  return (
    <>
      <p className="text-muted-foreground">{t('description')}</p>
      <div role="status" aria-label={t('loading')} className="space-y-6">
        <Skeleton className="h-7 w-48" />
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-150 w-full" />
      </div>
    </>
  );
}
