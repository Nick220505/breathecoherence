import { getLocale, getTranslations } from 'next-intl/server';

import { authService } from '@/features/auth/service';
import { redirect } from '@/i18n/routing';

export default async function TherapeuticAppointmentsPage() {
  const session = await authService.getSession();

  if (!session?.user) {
    const locale = await getLocale();
    return redirect({ href: '/login', locale });
  }

  const t = await getTranslations('TherapeuticAppointmentsPage');

  return (
    <main className="container mx-auto px-4 py-12">
      <h1 className="text-3xl font-bold">{t('title')}</h1>
    </main>
  );
}
