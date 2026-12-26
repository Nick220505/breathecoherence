import type { Metadata } from 'next';
import { Suspense } from 'react';
import { getLocale, getTranslations } from 'next-intl/server';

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
    <div className="container mx-auto px-4 py-12">
      <h1 className="mb-2 text-3xl font-bold">{t('title')}</h1>
      <div className="space-y-8">
        <Suspense fallback={<AppointmentsLoading />}>
          <AppointmentsContent />
        </Suspense>
      </div>
    </div>
  );
}
