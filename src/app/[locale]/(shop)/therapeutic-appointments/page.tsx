import type { Metadata } from 'next';
import { Suspense } from 'react';
import { getLocale, getTranslations } from 'next-intl/server';

import { PageHeader } from '@/components/page-header';
import { getPageAlternates } from '@/lib/site-metadata';

import { AppointmentsContent } from './components/appointments-content';
import { AppointmentsLoading } from './components/appointments-loading';

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const t = await getTranslations('TherapeuticAppointmentsPage');

  return {
    title: t('title'),
    description: t('description'),
    alternates: getPageAlternates(locale, () => '/therapeutic-appointments'),
  };
}

export default async function TherapeuticAppointmentsPage() {
  const t = await getTranslations('TherapeuticAppointmentsPage');

  return (
    <div className="page-container space-y-5 pt-8 pb-16 sm:pt-12 sm:pb-24">
      <PageHeader title={t('title')} />
      <Suspense fallback={<AppointmentsLoading />}>
        <AppointmentsContent />
      </Suspense>
    </div>
  );
}
