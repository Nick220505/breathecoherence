import { getTranslations } from 'next-intl/server';

import { Skeleton } from '@/components/ui/skeleton';

import { AppointmentFacts } from './appointment-facts';

export async function AppointmentsLoading() {
  const t = await getTranslations('AppointmentsLoading');

  return (
    <div className="space-y-10">
      <div className="space-y-5">
        <p className="text-muted-foreground max-w-2xl text-pretty">
          {t('description')}
        </p>
        <AppointmentFacts />
      </div>
      <Skeleton
        role="status"
        aria-label={t('loading')}
        className="h-120 rounded-3xl"
      />
    </div>
  );
}
